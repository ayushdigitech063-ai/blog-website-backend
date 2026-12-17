const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");

const apiV1Routes = require("./routes/index");
const { errorHandler } = require("./middlewares/error.middleware");
const { createApiError } = require("./utils/ApiError");

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: ["http://localhost:3000", "http://localhost:5173"],
    credentials: true,
  })
);
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true }));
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