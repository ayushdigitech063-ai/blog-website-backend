const express = require("express");
const {
  createUser,
  listUsers,
  getUserById,
  updateUser,
  createAuthor,
  listAuthors,
  getAuthorById,
  updateAuthor,
  toggleUserStatus,
  softDeleteUser,
  hardDeleteUser,
} = require("../controllers/user.controller");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { uploadImage } = require("../middlewares/upload.middleware");
const {
  createUserSchema,
  createAuthorSchema,
  updateAuthorSchema,
  updateUserSchema,
  toggleUserStatusSchema,
  userIdParamSchema,
  listUsersQuerySchema,
  listAuthorsQuerySchema,
} = require("../validations/user.validation");
const { ROLES } = require("../constants/roles");

const router = express.Router();

router.use(
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN)
);

// Internal Users (Admin & SEO Manager)
router.post(
  "/create",
  uploadImage.single("avatar"),
  validate(createUserSchema),
  createUser
);
router.get("/list", validate(listUsersQuerySchema), listUsers);
router.get("/details/:id", validate(userIdParamSchema), getUserById);
router.patch("/update/:id", validate(updateUserSchema), updateUser);

// Dedicated Authors
router.post(
  "/authors/create",
  uploadImage.single("avatar"),
  validate(createAuthorSchema),
  createAuthor
);
router.get("/authors/list", validate(listAuthorsQuerySchema), listAuthors);
router.get(
  "/authors/details/:id",
  validate(userIdParamSchema),
  getAuthorById
);
router.patch(
  "/authors/update/:id",
  uploadImage.single("avatar"),
  validate(updateAuthorSchema),
  updateAuthor
);

// Shared Status & Delete APIs (Works for both Internal Users & Authors)
router.patch("/status/:id", validate(toggleUserStatusSchema), toggleUserStatus);
router.delete("/soft-delete/:id", validate(userIdParamSchema), softDeleteUser);
router.delete(
  "/permanent-delete/:id",
  authorizeRoles(ROLES.SUPER_ADMIN),
  validate(userIdParamSchema),
  hardDeleteUser
);

module.exports = router;