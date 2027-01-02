const express = require("express");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { ROLES } = require("../constants/roles");
const {
  pageSlugParamSchema,
  upsertPageSeoSchema,
} = require("../validations/pageSeo.validation");
const {
  getPublicPageSeo,
  getPublicFooterLinks,
  listAllPageSeo,
  upsertPageSeo,
  deletePageSeo,
} = require("../controllers/pageSeo.controller");

const router = express.Router();

router.get("/public/footer-links", getPublicFooterLinks);

router.get("/public/:slug", validate(pageSlugParamSchema), getPublicPageSeo);

router.get(
  "/admin/list",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER),
  listAllPageSeo
);

router.put(
  "/admin/:slug",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER),
  validate(upsertPageSeoSchema),
  upsertPageSeo
);

router.delete(
  "/admin/:slug",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(pageSlugParamSchema),
  deletePageSeo
);

module.exports = router;