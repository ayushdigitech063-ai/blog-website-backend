const express = require("express");
const {
  createUser,
  listUsers,
  getUserById,
  updateUser,
  toggleUserStatus,
  softDeleteUser,
  hardDeleteUser,
} = require("../controllers/user.controller");
const { protect } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const {
  createUserSchema,
  updateUserSchema,
  toggleUserStatusSchema,
  userIdParamSchema,
  listUsersQuerySchema,
} = require("../validations/user.validation");
const { ROLES } = require("../constants/roles");

const router = express.Router();

router.use(protect, authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN));

router.post("/create", validate(createUserSchema), createUser);
router.get("/list", validate(listUsersQuerySchema), listUsers);
router.get("/details/:id", validate(userIdParamSchema), getUserById);
router.patch("/update/:id", validate(updateUserSchema), updateUser);
router.patch("/status/:id", validate(toggleUserStatusSchema), toggleUserStatus);
router.delete("/soft-delete/:id", validate(userIdParamSchema), softDeleteUser);
router.delete(
  "/permanent-delete/:id",
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(userIdParamSchema),
  hardDeleteUser
);

module.exports = router;