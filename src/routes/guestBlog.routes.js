const express = require("express");
const { uploadImage } = require("../middlewares/upload.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { ROLES } = require("../constants/roles");
const {
  submitGuestBlogSchema,
  approveGuestBlogSchema,
  rejectGuestBlogSchema,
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
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  listGuestBlogEnquiries
);
router.get(
  "/admin/details/:id",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  getGuestBlogEnquiryById
);
router.patch(
  "/admin/approve/:id",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  uploadImage.single("featuredImage"),
  validate(approveGuestBlogSchema),
  approveGuestBlogEnquiry
);
router.patch(
  "/admin/reject/:id",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(rejectGuestBlogSchema),
  rejectGuestBlogEnquiry
);

module.exports = router;