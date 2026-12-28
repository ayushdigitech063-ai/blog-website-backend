const express = require("express");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { ROLES } = require("../constants/roles");
const { upsertPageSeoSchema } = require("../validations/pageSeo.validation");
const {
  getPublicPageSeo,
  listAllPageSeo,
  upsertPageSeo,
  deletePageSeo,
} = require("../controllers/pageSeo.controller");

const router = express.Router();

// Public: Fetch SEO for any static page by slug (e.g., /public/offers)
router.get("/public/:slug", getPublicPageSeo);

// Admin & Super Admin: List all page SEO configs
router.get(
  "/admin/list",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN , ROLES.SEO_MANAGER),
  listAllPageSeo
);

// Admin & Super Admin: Create or update SEO for a page slug
router.put(
  "/admin/:slug",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN ,ROLES.SEO_MANAGER),
  validate(upsertPageSeoSchema),
  upsertPageSeo
);

// Admin & Super Admin: Delete a page SEO config
router.delete(
  "/admin/:slug",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  deletePageSeo
);

module.exports = router;