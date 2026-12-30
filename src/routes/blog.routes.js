const express = require("express");
const { uploadImage } = require("../middlewares/upload.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { ROLES } = require("../constants/roles");
const {
  createBlogSchema,
  updateBlogSchema,
  blogIdParamSchema,
  blogIdOrSlugParamSchema,
  listBlogsQuerySchema,
  latestBlogsQuerySchema,
} = require("../validations/blog.validation");
const {
  createBlog,
  listBlogs,
  listPublicBlogs,
  getPublicBlogDetails,
  getBlogDetails,
  updateBlog,
  softDeleteBlog,
  getLatestBlogs,
} = require("../controllers/blog.controller");

const router = express.Router();
const allBlogRoles = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.SEO_MANAGER,
  ROLES.AUTHOR,
];

// Public endpoints (profile blogs ke liye ?authorId=<USER_ID> bhejo)
router.get("/public/list", validate(listBlogsQuerySchema), listPublicBlogs);
router.get("/public/latest", validate(latestBlogsQuerySchema), getLatestBlogs);
router.get(
  "/public/:idOrSlug",
  validate(blogIdOrSlugParamSchema),
  getPublicBlogDetails
);

// Protected internal endpoints
router.post(
  "/create",
  protectForRoles(...allBlogRoles),
  authorizeRoles(...allBlogRoles),
  uploadImage.single("featuredImage"),
  validate(createBlogSchema),
  createBlog
);
router.get(
  "/list",
  protectForRoles(...allBlogRoles),
  authorizeRoles(...allBlogRoles),
  validate(listBlogsQuerySchema),
  listBlogs
);
router.get(
  "/details/:idOrSlug",
  protectForRoles(...allBlogRoles),
  authorizeRoles(...allBlogRoles),
  validate(blogIdOrSlugParamSchema),
  getBlogDetails
);
router.patch(
  "/update/:id",
  protectForRoles(...allBlogRoles),
  authorizeRoles(...allBlogRoles),
  uploadImage.single("featuredImage"),
  validate(updateBlogSchema),
  updateBlog
);
router.delete(
  "/soft-delete/:id",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(blogIdParamSchema),
  softDeleteBlog
);

module.exports = router;