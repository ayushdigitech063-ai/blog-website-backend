const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const {
  createUserService,
  listUsersService,
  getUserByIdService,
  updateUserService,
  toggleUserStatusService,
  softDeleteUserService,
  hardDeleteUserService,
} = require("../services/user.service");

const createUser = asyncHandler(async (req, res) => {
  const user = await createUserService(req.validatedData.body, req.user);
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
  toggleUserStatus,
  softDeleteUser,
  hardDeleteUser,
};