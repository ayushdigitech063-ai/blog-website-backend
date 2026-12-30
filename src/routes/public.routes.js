const express = require("express");
const { validate } = require("../middlewares/validate.middleware");
const {
  listSubCategoriesQuerySchema,
} = require("../validations/subCategory.validation");
const {
  publicAuthorSlugParamSchema,
  publicAuthorBlogsQuerySchema,
} = require("../validations/user.validation");
const {
  getNavbarCategories,
  getPublicCategories,
} = require("../controllers/category.controller");
const {
  getPublicSubCategories,
} = require("../controllers/subCategory.controller"); // <-- Optional

const {
  getPublicAuthorProfile,
  getPublicAuthorBlogs,
} = require("../controllers/user.controller");

const router = express.Router();

// Public Categories (Hover subcategories ke saath)
router.get("/categories/navbar", getNavbarCategories);
router.get("/categories", getPublicCategories);

// Optional: Standalone Public Subcategories (?category=<idOrSlug>)
router.get(
  "/subcategories",
  validate(listSubCategoriesQuerySchema),
  getPublicSubCategories
);

// Public Author Routes
router.get(
  "/authors/:slug",
  validate(publicAuthorSlugParamSchema),
  getPublicAuthorProfile
);
router.get(
  "/authors/:slug/blogs",
  validate(publicAuthorBlogsQuerySchema),
  getPublicAuthorBlogs
);

module.exports = router;