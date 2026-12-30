const { createApiError } = require("../utils/ApiError");

const errorHandler = (err, req, res, next) => {
  let error = err;

  if (err.code === 11000) {
    const keys = err.keyValue ? Object.keys(err.keyValue) : [];
    const field = keys[0];
    error = createApiError(
      409,
      field
        ? `Duplicate value for ${field}: '${err.keyValue[field]}' already exists`
        : "Duplicate value already exists"
    );
  }

  if (err.name === "CastError") {
    error = createApiError(400, `Invalid ${err.path}: ${err.value}`);
  }

  if (err.name === "ValidationError") {
    const errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    error = createApiError(
      400,
      errors.map((e) => e.message).join(", ") || "Validation error",
      errors
    );
  }

  // 4. Multer file upload errors (413 for size limit, 400 for others)
  if (err.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      error = createApiError(413, "Uploaded file is too large");
    } else {
      error = createApiError(400, err.message || "File upload error");
    }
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