const express = require("express");
const { uploadImage } = require("../middlewares/upload.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { ROLES } = require("../constants/roles");
const {
  submitGuestBlogSchema,
  approveGuestBlogSchema,
  rejectGuestBlogSchema,
  guestBlogIdParamSchema,
  listGuestBlogsQuerySchema,
} = require("../validations/blog.validation");
const {
  submitGuestBlog,
  listGuestBlogEnquiries,
  getGuestBlogEnquiryById,
  approveGuestBlogEnquiry,
  rejectGuestBlogEnquiry,
} = require("../controllers/guestBlog.controller");

const router = express.Router();

// Public guest submission
router.post(
  "/submit",
  uploadImage.single("featuredImage"),
  validate(submitGuestBlogSchema),
  submitGuestBlog
);

// Admin & Super Admin only
router.get(
  "/admin/list",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(listGuestBlogsQuerySchema),
  listGuestBlogEnquiries
);
router.get(
  "/admin/details/:id",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(guestBlogIdParamSchema),
  getGuestBlogEnquiryById
);
router.patch(
  "/admin/approve/:id",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  uploadImage.single("featuredImage"),
  validate(approveGuestBlogSchema),
  approveGuestBlogEnquiry
);
router.patch(
  "/admin/reject/:id",
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(rejectGuestBlogSchema),
  rejectGuestBlogEnquiry
);

module.exports = router;