const requiredEnvVars = [
  "MONGO_URI",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

const productionRequiredEnvVars = ["CORS_ORIGINS"];

const validateEnv = () => {
  const isProd = process.env.NODE_ENV === "production";

  const keysToCheck = isProd
    ? [...requiredEnvVars, ...productionRequiredEnvVars]
    : requiredEnvVars;

  const missing = keysToCheck.filter(
    (key) => !process.env[key] || !process.env[key].trim()
  );

  if (missing.length > 0) {
    console.error(
      `Missing required environment variables: ${missing.join(", ")}`
    );
    process.exit(1);
  }
};

module.exports = { validateEnv };