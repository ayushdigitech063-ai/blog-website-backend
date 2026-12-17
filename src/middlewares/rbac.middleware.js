const { createApiError } = require("../utils/ApiError");

const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(
        createApiError(403, "Forbidden: You do not have permission to perform this action")
      );
    }
    next();
  };
};

module.exports = { authorizeRoles };