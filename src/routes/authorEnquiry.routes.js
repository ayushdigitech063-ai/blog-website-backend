const express = require("express");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { uploadImage } = require("../middlewares/upload.middleware");
const { ROLES } = require("../constants/roles");
const {
  submitAuthorEnquirySchema,
  approveAuthorEnquirySchema,
  rejectAuthorEnquirySchema,
  authorEnquiryIdParamSchema,
  listAuthorEnquiriesQuerySchema,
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
  protectForRoles(...adminRoles),
  authorizeRoles(...adminRoles),
  validate(listAuthorEnquiriesQuerySchema),
  listAuthorEnquiries
);
router.get(
  "/admin/details/:id",
  protectForRoles(...adminRoles),
  authorizeRoles(...adminRoles),
  validate(authorEnquiryIdParamSchema),
  getAuthorEnquiryDetails
);
router.patch(
  "/admin/approve/:id",
  protectForRoles(...adminRoles),
  authorizeRoles(...adminRoles),
  validate(approveAuthorEnquirySchema),
  approveAuthorEnquiry
);
router.patch(
  "/admin/reject/:id",
  protectForRoles(...adminRoles),
  authorizeRoles(...adminRoles),
  validate(rejectAuthorEnquirySchema),
  rejectAuthorEnquiry
);

module.exports = router;