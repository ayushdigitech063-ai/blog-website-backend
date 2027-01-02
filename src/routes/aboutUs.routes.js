const express = require("express");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { uploadImage } = require("../middlewares/upload.middleware");
const { ROLES } = require("../constants/roles");
const { upsertAboutUsSchema } = require("../validations/aboutUs.validation");
const {
  getPublicAboutUs,
  getAdminAboutUs,
  upsertAboutUs,
} = require("../controllers/aboutUs.controller");

const router = express.Router();

// Public
router.get("/public", getPublicAboutUs);
// Admin & Super Admin
router.get(
  "/admin",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  getAdminAboutUs
);

router.put(
  "/admin",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  uploadImage.single("image"),
  validate(upsertAboutUsSchema),
  upsertAboutUs
);

module.exports = router;