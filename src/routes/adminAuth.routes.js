const express = require("express");
const {
  loginAdmin,
  refreshToken,
  getCurrentAdmin,
  logoutAdmin,
} = require("../controllers/adminAuth.controller");
const { validate } = require("../middlewares/validate.middleware");
const {
  adminLoginSchema,
  refreshTokenSchema,
} = require("../validations/adminAuth.validation");
const { protect } = require("../middlewares/auth.middleware");

const router = express.Router();

router.post("/login", validate(adminLoginSchema), loginAdmin);
router.post("/refresh-token", validate(refreshTokenSchema), refreshToken);
router.get("/me", protect, getCurrentAdmin);
router.post("/logout", protect, logoutAdmin);

module.exports = router;