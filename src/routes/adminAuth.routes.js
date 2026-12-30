const express = require("express");
const {
  loginAdmin,
  refreshSuperAdminToken,
  refreshAdminOnlyToken,
  refreshSeoManagerToken,
  getCurrentAdmin,
  logoutAdmin,
} = require("../controllers/adminAuth.controller");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const {
  adminLoginSchema,
  refreshTokenSchema,
} = require("../validations/adminAuth.validation");
const { ROLES } = require("../constants/roles");

const router = express.Router();

const internalRoles = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER];

router.post("/login", validate(adminLoginSchema), loginAdmin);

// Role-isolated refresh token endpoints
router.post(
  "/super-admin/refresh-token",
  validate(refreshTokenSchema),
  refreshSuperAdminToken
);
router.post(
  "/admin/refresh-token",
  validate(refreshTokenSchema),
  refreshAdminOnlyToken
);
router.post(
  "/seo-manager/refresh-token",
  validate(refreshTokenSchema),
  refreshSeoManagerToken
);

router.get("/me", protectForRoles(...internalRoles), authorizeRoles(...internalRoles), getCurrentAdmin);
router.post("/logout", protectForRoles(...internalRoles), authorizeRoles(...internalRoles), logoutAdmin);

module.exports = router;