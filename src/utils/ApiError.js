const createApiError = (statusCode, message = "Something went wrong", errors = []) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.success = false;
  error.errors = errors;
  Error.captureStackTrace(error, createApiError);
  return error;
};

module.exports = { createApiError };