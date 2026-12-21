const express = require("express");
const {
  createCategory,
  getAdminCategories,
  updateCategory,
  reorderNavbarCategories,
  deleteCategory,
  toggleCategoryStatus,
  toggleSubCategoryStatus

} = require("../controllers/category.controller");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const {
  createCategorySchema,
  updateCategorySchema,
  reorderNavbarSchema,
  categoryIdParamSchema,
  toggleSubCategoryStatusSchema,
  toggleCategoryStatusSchema
} = require("../validations/category.validation");
const { ROLES } = require("../constants/roles");

const router = express.Router();

// Is file ke sabhi routes login-protected hain
router.use(protect);

// Admin View Route (Super Admin, Admin & Editor can view all including inactive)
router.get(
  "/all",
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.EDITOR),
  getAdminCategories
);

// Super Admin Exclusive Write Routes
router.post(
  "/create",
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(createCategorySchema),
  createCategory
);

router.patch(
  "/navbar/reorder",
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(reorderNavbarSchema),
  reorderNavbarCategories
);

router.patch(
  "/update/:id",
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(updateCategorySchema),
  updateCategory
);

router.delete(
  "/delete/:id",
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(categoryIdParamSchema),
  deleteCategory
);

router.patch(
  "/status/:id",
    authorizeRoles(ROLES.SUPER_ADMIN),
  validate(toggleCategoryStatusSchema),
  toggleCategoryStatus
);

// Single subcategory status toggle
router.patch(
  "/:id/subcategories/:subId/status",
    authorizeRoles(ROLES.SUPER_ADMIN),
  validate(toggleSubCategoryStatusSchema),
  toggleSubCategoryStatus
);

module.exports = router;