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
  if (!role || !allowedRoles.includes(role)) {
    throw createApiError(
      401,
      "Invalid credentials. Please check your details and try again."
    );
  }

  const user = await User.findOne({ email, role }).select("+password");

  if (!user) {
    throw createApiError(
      401,
      "Invalid credentials. Please check your details and try again."
    );
  }

  if (user.isDeleted) {
    throw createApiError(
      403,
      "Your account is currently unavailable. Please contact support."
    );
  }

  if (!user.isActive) {
    throw createApiError(
      403,
      "Your account is currently unavailable. Please contact support."
    );
  }

  const isPasswordMatch = await user.comparePassword(password);
  if (!isPasswordMatch) {
    throw createApiError(
      401,
      "Invalid credentials. Please check your details and try again."
    );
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

const refreshUserTokenService = async (incomingRefreshToken, expectedRole) => {
  if (!incomingRefreshToken) {
    throw createApiError(401, "Session expired. Please log in again.");
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingRefreshToken);
  } catch (err) {
    throw createApiError(
      401,
      "Invalid or expired refresh token. Please log in again."
    );
  }

  if (decoded.type && decoded.type !== "refresh") {
    throw createApiError(401, "Invalid token type for refresh");
  }

  // Strict role isolation check
  if (expectedRole && decoded.role !== expectedRole) {
    throw createApiError(401, "Session role mismatch. Please log in again.");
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

// Role-specific refresh services
const refreshSuperAdminTokenService = (token) =>
  refreshUserTokenService(token, ROLES.SUPER_ADMIN);

const refreshAdminOnlyTokenService = (token) =>
  refreshUserTokenService(token, ROLES.ADMIN);

const refreshSeoManagerTokenService = (token) =>
  refreshUserTokenService(token, ROLES.SEO_MANAGER);

const refreshAuthorTokenService = (token) =>
  refreshUserTokenService(token, ROLES.AUTHOR);

const logoutUserService = async (userId) => {
  await User.findByIdAndUpdate(userId, { refreshToken: null });
};

module.exports = {
  loginAdminService,
  loginAuthorService,
  refreshSuperAdminTokenService,
  refreshAdminOnlyTokenService,
  refreshSeoManagerTokenService,
  refreshAuthorTokenService,
  logoutAdminService: logoutUserService,
};