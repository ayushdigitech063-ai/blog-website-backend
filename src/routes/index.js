const express = require("express");
const publicRoutes = require("./public.routes");
const adminAuthRoutes = require("./adminAuth.routes");
const authorAuthRoutes = require("./authorAuth.routes");
const categoryRoutes = require("./category.routes");
const subCategoryRoutes = require("./subCategory.routes"); // <-- Added
const userRoutes = require("./user.routes");
const uploadRoutes = require("./upload.routes");
const guestBlogRoutes = require("./guestBlog.routes");
const blogRoutes = require("./blog.routes");
const authorEnquiryRoutes = require("./authorEnquiry.routes");
const siteInfoRoutes = require("./siteInfo.routes");
const packageRoutes = require("./package.routes");
const pageSeoRoutes = require("./pageSeo.routes");
const writeForUsRoutes = require("./writeForUs.routes");
const bannerRoutes = require("./banner.routes"); // <-- Added
const aboutUsRoutes = require("./aboutUs.routes");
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
router.use("/admin/subcategories", subCategoryRoutes); // <-- Added
router.use("/admin/users", userRoutes);
router.use("/site-info", siteInfoRoutes);
router.use("/author-enquiries", authorEnquiryRoutes);
router.use("/packages", packageRoutes);
router.use("/page-seo", pageSeoRoutes);
router.use("/write-for-us", writeForUsRoutes);
router.use("/banners", bannerRoutes); // <-- Added
router.use("/about-us", aboutUsRoutes);

// New Blog & Media routes
router.use("/upload", uploadRoutes);
router.use("/guest-blogs", guestBlogRoutes);
router.use("/blogs", blogRoutes);

module.exports = router;