const express = require("express");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { ROLES } = require("../constants/roles");
const {
  createPackageSchema,
  updatePackageSchema,
  togglePackageStatusSchema,
  packageIdParamSchema,
  authorIdParamSchema,
  assignPackageSchema,
} = require("../validations/package.validation");
const {
  createPackage,
  getPublicPackages,
  listAdminPackages,
  updatePackage,
  togglePackageStatus,
  deletePackage,
  assignPackageToAuthor,
  getMyQuota,
  getAuthorPackageHistory,
} = require("../controllers/package.controller");

const router = express.Router();

// Public Offers Page
router.get("/public", getPublicPackages);

// Author Dashboard Quota
router.get(
  "/my-quota",
  protectForRoles(ROLES.AUTHOR),
  authorizeRoles(ROLES.AUTHOR),
  getMyQuota
);

// Admin & Super Admin: Package CRUD
router.post(
  "/create",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(createPackageSchema),
  createPackage
);
router.get(
  "/admin/list",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  listAdminPackages
);
router.patch(
  "/update/:id",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(updatePackageSchema),
  updatePackage
);
router.patch(
  "/status/:id",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(togglePackageStatusSchema),
  togglePackageStatus
);
router.delete(
  "/delete/:id",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(packageIdParamSchema),
  deletePackage
);

// Admin & Super Admin: Assign / Upgrade / Add-On Package to Author
router.post(
  "/assign",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(assignPackageSchema),
  assignPackageToAuthor
);
router.get(
  "/history/:authorId",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(authorIdParamSchema),
  getAuthorPackageHistory
);

module.exports = router;