const { createApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");
const { verifyAccessToken } = require("../utils/jwt");
const { User } = require("../models/User.model");
const { ROLE_COOKIE_MAP } = require("../constants/roles");

const extractAccessTokenFromCookies = (cookies = {}) => {
  for (const roleKey of Object.keys(ROLE_COOKIE_MAP)) {
    const cookieName = ROLE_COOKIE_MAP[roleKey].access;
    if (cookies[cookieName]) {
      return cookies[cookieName];
    }
  }
  return null;
};

const protect = asyncHandler(async (req, res, next) => {
  let token = null;

  if (req.headers.authorization?.startsWith("Bearer ")) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) {
    token = extractAccessTokenFromCookies(req.cookies);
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

  req.user = user;
  next();
});

module.exports = { protect };