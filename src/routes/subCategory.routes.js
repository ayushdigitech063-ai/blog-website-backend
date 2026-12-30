const express = require("express");
const {
  createSubCategory,
  getAdminSubCategories,
  updateSubCategory,
  toggleSubCategoryStatus,
  deleteSubCategory,
} = require("../controllers/subCategory.controller");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const {
  createSubCategorySchema,
  updateSubCategorySchema,
  toggleSubCategoryStatusSchema,
  subCategoryIdParamSchema,
  listSubCategoriesQuerySchema,
} = require("../validations/subCategory.validation");
const { ROLES } = require("../constants/roles");

const router = express.Router();

router.use(protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER));

// Admin View Route
router.get(
  "/all",
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER),
  validate(listSubCategoriesQuerySchema),
  getAdminSubCategories
);

// Super Admin Exclusive Write Routes
router.post(
  "/create",
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(createSubCategorySchema),
  createSubCategory
);

router.patch(
  "/update/:id",
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(updateSubCategorySchema),
  updateSubCategory
);

router.patch(
  "/status/:id",
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(toggleSubCategoryStatusSchema),
  toggleSubCategoryStatus
);

router.delete(
  "/delete/:id",
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(subCategoryIdParamSchema),
  deleteSubCategory
);

module.exports = router;