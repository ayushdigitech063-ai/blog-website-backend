const express = require("express");
const {
  loginAdmin,
  refreshToken,
  getCurrentAdmin,
  logoutAdmin,
} = require("../controllers/adminAuth.controller");
const { protect } = require("../middlewares/auth.middleware");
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
router.post("/refresh-token", validate(refreshTokenSchema), refreshToken);
router.get("/me", protect, authorizeRoles(...internalRoles), getCurrentAdmin);
router.post("/logout", protect, authorizeRoles(...internalRoles), logoutAdmin);

module.exports = router;