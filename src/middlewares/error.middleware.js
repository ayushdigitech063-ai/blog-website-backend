const { createApiError } = require("../utils/ApiError");

const errorHandler = (err, req, res, next) => {
  let error = err;

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    error = createApiError(
      409,
      `Duplicate value for ${field}: '${err.keyValue[field]}' already exists`
    );
  }

  if (err.name === "CastError") {
    error = createApiError(400, `Invalid ${err.path}: ${err.value}`);
  }

  const statusCode = error.statusCode || 500;
  const message = error.message || "Internal Server Error";

  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    errors: error.errors || [],
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
};

module.exports = { errorHandler };