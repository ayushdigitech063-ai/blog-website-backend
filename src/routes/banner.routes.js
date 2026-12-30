const express = require("express");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { uploadImage } = require("../middlewares/upload.middleware"); // match your Multer middleware export
const { ROLES } = require("../constants/roles");
const {
  bannerPageParamSchema,
  upsertBannerSchema,
} = require("../validations/banner.validation");
const {
  listPublicBanners,
  getPublicBannerByPage,
  listAdminBanners,
  upsertBanner,
} = require("../controllers/banner.controller");

const router = express.Router();


router.get("/public/list", listPublicBanners);

// Public: Fetch active banner for a specific page (e.g., /public/landing)
router.get(
  "/public/:page",
  validate(bannerPageParamSchema),
  getPublicBannerByPage
);

// Admin & Super Admin: List all banners (including inactive)
router.get(
  "/admin/list",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  listAdminBanners
);

// Admin & Super Admin: Create or update banner for a page
router.put(
  "/admin/:page",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  uploadImage.single("backgroundImage"),
  validate(upsertBannerSchema),
  upsertBanner
);

module.exports = router;