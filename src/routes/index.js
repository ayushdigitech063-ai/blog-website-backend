const express = require("express");
const publicRoutes = require("./public.routes");
const adminAuthRoutes = require("./adminAuth.routes");
const categoryRoutes = require("./category.routes");
const { sendResponse } = require("../utils/ApiResponse");

const router = express.Router();

// Health Check Endpoint
router.get("/health", (req, res) => {
  return sendResponse(
    res,
    200,
    {
      status: "healthy",
      environment: process.env.NODE_ENV || "development",
      timestamp: new Date().toISOString(),
    },
    "BlogSphere API is running"
  );
});

// 1. Public Routes (No Auth Required)
router.use("/public", publicRoutes);

// 2. Admin & Protected Routes (Auth Required)
router.use("/admin/auth", adminAuthRoutes);
router.use("/admin/categories", categoryRoutes);

module.exports = router;