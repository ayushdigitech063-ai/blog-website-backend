const { createApiError } = require("../utils/ApiError");

const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse({
    body: req.body,
    params: req.params,
    query: req.query,
  });

  if (!result.success) {
    const formattedErrors = result.error.issues.map((err) => {
      // Remove 'body', 'params', or 'query' prefix so frontend gets clean field name like 'email'
      const cleanPath = err.path.slice(1).join(".") || err.path.join(".");
      return {
        field: cleanPath,
        message: err.message,
      };
    });

    return next(createApiError(400, "Validation failed", formattedErrors));
  }

  req.validatedData = result.data;
  next();
};

module.exports = { validate };