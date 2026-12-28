const express = require("express");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { ROLES } = require("../constants/roles");
const {
  createPackageSchema,
  updatePackageSchema,
  togglePackageStatusSchema,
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
router.get("/my-quota", protect, authorizeRoles(ROLES.AUTHOR), getMyQuota);

// Admin & Super Admin: Package CRUD
router.post(
  "/create",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(createPackageSchema),
  createPackage
);
router.get(
  "/admin/list",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  listAdminPackages
);
router.patch(
  "/update/:id",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(updatePackageSchema),
  updatePackage
);
router.patch(
  "/status/:id",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(togglePackageStatusSchema),
  togglePackageStatus
);
router.delete(
  "/delete/:id",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  deletePackage
);

// Admin & Super Admin: Assign / Upgrade / Add-On Package to Author
router.post(
  "/assign",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(assignPackageSchema),
  assignPackageToAuthor
);
router.get(
  "/history/:authorId",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  getAuthorPackageHistory
);

module.exports = router;