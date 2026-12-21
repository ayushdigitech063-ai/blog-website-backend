const express = require("express");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { uploadImage } = require("../middlewares/upload.middleware");
const { ROLES } = require("../constants/roles");
const {
  submitAuthorEnquirySchema,
  approveAuthorEnquirySchema,
  rejectAuthorEnquirySchema,
} = require("../validations/authorEnquiry.validation");
const {
  submitAuthorEnquiry,
  listAuthorEnquiries,
  getAuthorEnquiryDetails,
  approveAuthorEnquiry,
  rejectAuthorEnquiry,
} = require("../controllers/authorEnquiry.controller");

const router = express.Router();

const adminRoles = [ROLES.SUPER_ADMIN, ROLES.ADMIN];

// Public submit route (Multer memory buffer -> Zod validate -> Service uploads to Cloudinary)
router.post(
  "/submit",
  uploadImage.single("avatar"),
  validate(submitAuthorEnquirySchema),
  submitAuthorEnquiry
);

// Admin & Super Admin review routes
router.get(
  "/admin/list",
  protect,
  authorizeRoles(...adminRoles),
  listAuthorEnquiries
);
router.get(
  "/admin/details/:id",
  protect,
  authorizeRoles(...adminRoles),
  getAuthorEnquiryDetails
);
router.patch(
  "/admin/approve/:id",
  protect,
  authorizeRoles(...adminRoles),
  validate(approveAuthorEnquirySchema),
  approveAuthorEnquiry
);
router.patch(
  "/admin/reject/:id",
  protect,
  authorizeRoles(...adminRoles),
  validate(rejectAuthorEnquirySchema),
  rejectAuthorEnquiry
);

module.exports = router;