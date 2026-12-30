const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const { createApiError } = require("../utils/ApiError");
const {
  createUserService,
  listUsersService,
  getUserByIdService,
  updateUserService,
  createAuthorService,
  listAuthorsService,
  getAuthorByIdService,
  updateAuthorService,
  getPublicAuthorProfileService,
  getPublicAuthorBlogsService,
  toggleUserStatusService,
  softDeleteUserService,
  hardDeleteUserService,
} = require("../services/user.service");

const createUser = asyncHandler(async (req, res) => {
  const user = await createUserService(
    req.validatedData.body,
    req.file,
    req.user
  );
  return sendResponse(res, 201, user, "User created successfully");
});

const listUsers = asyncHandler(async (req, res) => {
  const result = await listUsersService(req.validatedData.query, req.user);
  return sendResponse(res, 200, result, "Users fetched successfully");
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await getUserByIdService(req.validatedData.params.id, req.user);
  return sendResponse(res, 200, user, "User fetched successfully");
});

const updateUser = asyncHandler(async (req, res) => {
  const updated = await updateUserService(
    req.validatedData.params.id,
    req.validatedData.body,
    req.user
  );
  return sendResponse(res, 200, updated, "User updated successfully");
});

const createAuthor = asyncHandler(async (req, res) => {
  const author = await createAuthorService(
    req.validatedData.body,
    req.file,
    req.user
  );
  return sendResponse(res, 201, author, "Author created successfully");
});

const listAuthors = asyncHandler(async (req, res) => {
  const result = await listAuthorsService(req.validatedData.query, req.user);
  return sendResponse(res, 200, result, "Authors fetched successfully");
});

const getAuthorById = asyncHandler(async (req, res) => {
  const author = await getAuthorByIdService(
    req.validatedData.params.id,
    req.user
  );
  return sendResponse(res, 200, author, "Author fetched successfully");
});

const updateAuthor = asyncHandler(async (req, res) => {
  if (!req.file && Object.keys(req.validatedData.body).length === 0) {
    throw createApiError(
      400,
      "At least one field or avatar image must be provided for update"
    );
  }
  const updated = await updateAuthorService(
    req.validatedData.params.id,
    req.validatedData.body,
    req.file,
    req.user
  );
  return sendResponse(res, 200, updated, "Author updated successfully");
});

const getPublicAuthorProfile = asyncHandler(async (req, res) => {
  const data = await getPublicAuthorProfileService(
    req.validatedData.params.slug
  );
  return sendResponse(res, 200, data, "Author profile fetched successfully");
});

const getPublicAuthorBlogs = asyncHandler(async (req, res) => {
  const data = await getPublicAuthorBlogsService(
    req.validatedData.params.slug,
    req.validatedData.query
  );
  return sendResponse(res, 200, data, "Author blogs fetched successfully");
});

const toggleUserStatus = asyncHandler(async (req, res) => {
  const updated = await toggleUserStatusService(
    req.validatedData.params.id,
    req.validatedData.body.isActive,
    req.user
  );
  const statusText = updated.isActive ? "activated" : "deactivated";
  return sendResponse(res, 200, updated, `User ${statusText} successfully`);
});

const softDeleteUser = asyncHandler(async (req, res) => {
  await softDeleteUserService(req.validatedData.params.id, req.user);
  return sendResponse(res, 200, null, "User soft deleted successfully");
});

const hardDeleteUser = asyncHandler(async (req, res) => {
  await hardDeleteUserService(req.validatedData.params.id, req.user);
  return sendResponse(res, 200, null, "User permanently deleted successfully");
});

module.exports = {
  createUser,
  listUsers,
  getUserById,
  updateUser,
  createAuthor,
  listAuthors,
  getAuthorById,
  updateAuthor,
  getPublicAuthorProfile,
  getPublicAuthorBlogs,
  toggleUserStatus,
  softDeleteUser,
  hardDeleteUser,
};