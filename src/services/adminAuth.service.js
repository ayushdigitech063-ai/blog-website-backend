const crypto = require("crypto");
const { User } = require("../models/User.model");
const { createApiError } = require("../utils/ApiError");
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} = require("../utils/jwt");
const { ROLES } = require("../constants/roles");

const hashToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

const loginAdminService = async ({ email, password }) => {
  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    throw createApiError(401, "Invalid email or password");
  }

  if (![ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EDITOR].includes(user.role)) {
    throw createApiError(403, "Access denied: Admin privileges required");
  }

  if (!user.isActive) {
    throw createApiError(403, "Your admin account has been deactivated");
  }

  const isPasswordMatch = await user.comparePassword(password);
  if (!isPasswordMatch) {
    throw createApiError(401, "Invalid email or password");
  }

  const accessToken = generateAccessToken({ id: user._id, role: user.role });
  const refreshToken = generateRefreshToken({ id: user._id });

  user.refreshToken = hashToken(refreshToken);
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const userObj = user.toObject();
  delete userObj.password;
  delete userObj.refreshToken;

  return { user: userObj, accessToken, refreshToken };
};

const refreshAdminTokenService = async (incomingRefreshToken) => {
  if (!incomingRefreshToken) {
    throw createApiError(401, "Refresh token missing");
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingRefreshToken);
  } catch (err) {
    throw createApiError(401, "Invalid or expired refresh token. Please log in again.");
  }

  const user = await User.findById(decoded.id).select("+refreshToken");
  if (!user || !user.isActive) {
    throw createApiError(401, "User not found or deactivated");
  }

  const incomingHash = hashToken(incomingRefreshToken);
  if (!user.refreshToken || user.refreshToken !== incomingHash) {
    user.refreshToken = null;
    await user.save({ validateBeforeSave: false });
    throw createApiError(401, "Refresh token reuse detected or revoked. Please log in again.");
  }

  const newAccessToken = generateAccessToken({ id: user._id, role: user.role });
  const newRefreshToken = generateRefreshToken({ id: user._id });

  user.refreshToken = hashToken(newRefreshToken);
  await user.save({ validateBeforeSave: false });

  return { accessToken: newAccessToken, refreshToken: newRefreshToken };
};

const logoutAdminService = async (userId) => {
  await User.findByIdAndUpdate(userId, { refreshToken: null });
};

module.exports = {
  loginAdminService,
  refreshAdminTokenService,
  logoutAdminService,
};