const express = require("express");
const {
  loginAuthor,
  refreshAuthorToken,
  getCurrentAdmin,
  logoutAdmin,
} = require("../controllers/adminAuth.controller");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const {
  authorLoginSchema,
  refreshTokenSchema,
} = require("../validations/adminAuth.validation");
const { ROLES } = require("../constants/roles");

const router = express.Router();

router.post("/login", validate(authorLoginSchema), loginAuthor);
router.post(
  "/refresh-token",
  validate(refreshTokenSchema),
  refreshAuthorToken
);
router.get("/me", protect, authorizeRoles(ROLES.AUTHOR), getCurrentAdmin);
router.post("/logout", protect, authorizeRoles(ROLES.AUTHOR), logoutAdmin);

module.exports = router;