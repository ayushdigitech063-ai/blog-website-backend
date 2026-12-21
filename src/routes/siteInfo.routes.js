const express = require("express");
const { validate } = require("../middlewares/validate.middleware");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { ROLES } = require("../constants/roles");
const { updateSiteInfoSchema } = require("../validations/siteInfo.validation");
const {
  getPublicSiteInfo,
  getAdminSiteInfo,
  updateSiteInfo,
} = require("../controllers/siteInfo.controller");

const router = express.Router();

// Public route (for header / footer / contact UI)
router.get("/public", getPublicSiteInfo);

//  Super Admin only
router.get(
  "/admin",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN),
  getAdminSiteInfo
);
router.patch(
  "/admin",
  protect,
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(updateSiteInfoSchema),
  updateSiteInfo
);

module.exports = router;