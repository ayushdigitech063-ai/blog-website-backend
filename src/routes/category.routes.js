const express = require("express");
const {
  createCategory,
  getAdminCategories,
  updateCategory,
  reorderNavbarCategories,
  reorderFooterCategories,
  deleteCategory,
  toggleCategoryStatus,
} = require("../controllers/category.controller");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const {
  createCategorySchema,
  updateCategorySchema,
  reorderNavbarSchema,
  reorderFooterSchema,
  categoryIdParamSchema,
  toggleCategoryStatusSchema,
} = require("../validations/category.validation");
const { ROLES } = require("../constants/roles");

const router = express.Router();

router.use(protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER));

router.get(
  "/all",
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER),
  getAdminCategories
);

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
  "/footer/reorder",
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(reorderFooterSchema),
  reorderFooterCategories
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

module.exports = router;