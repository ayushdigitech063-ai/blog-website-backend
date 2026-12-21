const express = require("express");
const { uploadImage } = require("../middlewares/upload.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { ROLES } = require("../constants/roles");
const {
  createBlogSchema,
  updateBlogSchema,
} = require("../validations/blog.validation");
const {
  createBlog,
  listBlogs,
  listPublicBlogs,
  getBlogDetails,
  updateBlog,
  softDeleteBlog,
  getLatestBlogs
} = require("../controllers/blog.controller");

const router = express.Router();
const allBlogRoles = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.SEO_MANAGER,
  ROLES.AUTHOR,
];

// Public endpoints (profile blogs ke liye ?authorId=<USER_ID> bhejo)
router.get("/public/list", listPublicBlogs);
router.get("/public/latest", getLatestBlogs);
router.get("/public/:idOrSlug", getBlogDetails);


// Protected internal endpoints
router.post(
  "/create",
  protect,
  authorizeRoles(...allBlogRoles),
  uploadImage.single("featuredImage"),
  validate(createBlogSchema),
  createBlog
);
router.get("/list", protect, authorizeRoles(...allBlogRoles), listBlogs);
router.get(
  "/details/:idOrSlug",
  protect,
  authorizeRoles(...allBlogRoles),
  getBlogDetails
);
router.patch(
  "/update/:id",
  protect,
  authorizeRoles(...allBlogRoles),
  uploadImage.single("featuredImage"),
  validate(updateBlogSchema),
  updateBlog
);
router.delete(
  "/soft-delete/:id",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  softDeleteBlog
);

module.exports = router;