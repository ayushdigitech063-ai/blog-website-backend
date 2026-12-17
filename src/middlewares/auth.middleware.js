const { createApiError } = require("../utils/ApiError");
const { asyncHandler } = require("../utils/asyncHandler");
const { verifyAccessToken } = require("../utils/jwt");
const { User } = require("../models/User.model");

const protect = asyncHandler(async (req, res, next) => {
  let token = req.cookies?.accessToken;

  if (!token && req.headers.authorization?.startsWith("Bearer ")) {
    token = req.headers.authorization.split(" ")[1];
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

  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) {
    throw createApiError(401, "Account not found or deactivated");
  }

  req.user = user;
  next();
});

module.exports = { protect };