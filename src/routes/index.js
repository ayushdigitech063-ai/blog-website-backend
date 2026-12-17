const express = require("express");
const publicRoutes = require("./public.routes");
const adminAuthRoutes = require("./adminAuth.routes");
const authorAuthRoutes = require("./authorAuth.routes");
const categoryRoutes = require("./category.routes");
const userRoutes = require("./user.routes");
const { sendResponse } = require("../utils/ApiResponse");

const router = express.Router();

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

router.use("/public", publicRoutes);
router.use("/admin/auth", adminAuthRoutes);
router.use("/author/auth", authorAuthRoutes);
router.use("/admin/categories", categoryRoutes);
router.use("/admin/users", userRoutes);

module.exports = router;