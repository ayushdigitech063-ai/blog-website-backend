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

const loginUserService = async ({ email, password, role }, allowedRoles) => {
  // 1. Check ki portal is role ko allow karta hai ya nahi
  if (!role || !allowedRoles.includes(role)) {
    throw createApiError(401, "Invalid email, password, or role");
  }

  // 2. DB mein email aur role dono ek saath match karo
  const user = await User.findOne({ email, role }).select("+password");

  // Generic 401 — koi hint mat do ki email sahi thi ya role
  if (!user) {
    throw createApiError(401, "Invalid email, password, or role");
  }

  if (user.isDeleted) {
    throw createApiError(403, "This account has been deleted");
  }

  if (!user.isActive) {
    throw createApiError(403, "Your account has been deactivated. Contact admin.");
  }

  const isPasswordMatch = await user.comparePassword(password);
  if (!isPasswordMatch) {
    throw createApiError(401, "Invalid email, password, or role");
  }

  const accessToken = generateAccessToken({
    id: user._id,
    role: user.role,
    type: "access",
  });
  const refreshToken = generateRefreshToken({
    id: user._id,
    role: user.role,
    type: "refresh",
  });

  user.refreshToken = hashToken(refreshToken);
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const userObj = user.toObject();
  delete userObj.password;
  delete userObj.refreshToken;

  return { user: userObj, accessToken, refreshToken };
};

const loginAdminService = (credentials) =>
  loginUserService(credentials, [
    ROLES.SUPER_ADMIN,
    ROLES.ADMIN,
    ROLES.SEO_MANAGER,
  ]);

const loginAuthorService = (credentials) =>
  loginUserService(credentials, [ROLES.AUTHOR]);

const refreshUserTokenService = async (incomingRefreshToken) => {
  if (!incomingRefreshToken) {
    throw createApiError(401, "Refresh token missing");
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingRefreshToken);
  } catch (err) {
    throw createApiError(401, "Invalid or expired refresh token. Please log in again.");
  }

  if (decoded.type && decoded.type !== "refresh") {
    throw createApiError(401, "Invalid token type for refresh");
  }

  const user = await User.findById(decoded.id).select("+refreshToken");
  if (!user || user.isDeleted || !user.isActive) {
    throw createApiError(401, "Account not found, deactivated, or deleted");
  }

  if (decoded.role && user.role !== decoded.role) {
    user.refreshToken = null;
    await user.save({ validateBeforeSave: false });
    throw createApiError(401, "Role mismatch detected. Please log in again.");
  }

  const incomingHash = hashToken(incomingRefreshToken);
  if (!user.refreshToken || user.refreshToken !== incomingHash) {
    user.refreshToken = null;
    await user.save({ validateBeforeSave: false });
    throw createApiError(
      401,
      "Refresh token reuse detected or revoked. Please log in again."
    );
  }

  const newAccessToken = generateAccessToken({
    id: user._id,
    role: user.role,
    type: "access",
  });
  const newRefreshToken = generateRefreshToken({
    id: user._id,
    role: user.role,
    type: "refresh",
  });

  user.refreshToken = hashToken(newRefreshToken);
  await user.save({ validateBeforeSave: false });

  return {
    role: user.role,
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
};

const logoutUserService = async (userId) => {
  await User.findByIdAndUpdate(userId, { refreshToken: null });
};

module.exports = {
  loginAdminService,
  loginAuthorService,
  refreshAdminTokenService: refreshUserTokenService,
  logoutAdminService: logoutUserService,
};