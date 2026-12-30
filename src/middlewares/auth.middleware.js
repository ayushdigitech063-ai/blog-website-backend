const { createApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");
const { verifyAccessToken } = require("../utils/jwt");
const { User } = require("../models/User.model");
const { ROLE_COOKIE_MAP } = require("../constants/roles");

const extractAccessTokenFromCookies = (cookies = {}, allowedRoles = []) => {
  const rolesToCheck =
    Array.isArray(allowedRoles) && allowedRoles.length > 0
      ? allowedRoles
      : Object.keys(ROLE_COOKIE_MAP);

  for (const roleKey of rolesToCheck) {
    const cookieName = ROLE_COOKIE_MAP[roleKey]?.access;
    if (cookieName && cookies[cookieName]) {
      return cookies[cookieName];
    }
  }
  return null;
};

const protectForRoles = (...allowedRoles) =>
  asyncHandler(async (req, res, next) => {
    let token = null;

    if (req.headers.authorization?.startsWith("Bearer ")) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      token = extractAccessTokenFromCookies(req.cookies, allowedRoles);
    }

    if (!token) {
      throw createApiError(401, "Unauthorized: Please log in to continue");
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      throw createApiError(401, "Invalid or expired access token");
    }

    if (decoded.type && decoded.type !== "access") {
      throw createApiError(401, "Invalid token type");
    }

    const user = await User.findById(decoded.id);
    if (!user || user.isDeleted || !user.isActive) {
      throw createApiError(401, "Account not found, deactivated, or deleted");
    }

    if (decoded.role && user.role !== decoded.role) {
      throw createApiError(401, "Role mismatch detected. Please log in again.");
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
      throw createApiError(
        403,
        "Forbidden: You do not have permission to access this resource"
      );
    }

    req.user = user;
    next();
  });

// Backward-compatible: keeps all existing routes using `protect` working unchanged
const protect = protectForRoles();

module.exports = { protect, protectForRoles };