const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");

const apiV1Routes = require("./routes/index");
const { errorHandler } = require("./middlewares/error.middleware");
const { createApiError } = require("./utils/ApiError");

const app = express();

// Trust first proxy (required on Render, Nginx, Cloudflare for secure cookies & client IP)
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// Parse comma-separated origins from .env
const allowedOrigins = (
  process.env.CORS_ORIGINS
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, "")) // remove spaces & trailing slashes
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no Origin header (Postman, curl, health checks, server-to-server)
    if (!origin) return callback(null, true);

    const normalizedOrigin = origin.replace(/\/+$/, "");
    if (allowedOrigins.includes(normalizedOrigin)) {
      return callback(null, true);
    }

    return callback(
      createApiError(403, `CORS policy blocked access from origin: ${origin}`)
    );
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  optionsSuccessStatus: 200, // avoids issues with older browsers/proxies on 204
};

app.use(helmet());
app.use(cors(corsOptions));
app.use(express.json({ limit: "100kb" })); // safer for rich HTML blog content than 10kb
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());

// Mount All v1 Routes from routes/index.js
app.use("/api/v1", apiV1Routes);

// Safe 404 Handler (Works cleanly in Express v4 & v5)
app.use((req, res, next) => {
  next(createApiError(404, `Route ${req.originalUrl} not found`));
});

// Global Error Handler
app.use(errorHandler);

module.exports = app;