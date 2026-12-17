const { User } = require("../models/User.model");
const { createApiError } = require("../utils/ApiError");
const { ROLES } = require("../constants/roles");

const ADMIN_MANAGED_ROLES = [ROLES.SEO_MANAGER, ROLES.AUTHOR];

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const assertCanManageTargetRole = (actorRole, targetRole, actionLabel) => {
  if (targetRole === ROLES.SUPER_ADMIN) {
    throw createApiError(403, `Cannot ${actionLabel} a Super Admin account`);
  }
  if (actorRole === ROLES.ADMIN && !ADMIN_MANAGED_ROLES.includes(targetRole)) {
    throw createApiError(
      403,
      `Admin can only ${actionLabel} SEO Manager and Author accounts`
    );
  }
};

const createUserService = async (payload, actor) => {
  assertCanManageTargetRole(actor.role, payload.role, "create");

  const existingUser = await User.findOne({ email: payload.email });
  if (existingUser) {
    throw createApiError(409, "A user with this email already exists");
  }

  const newUser = await User.create({
    ...payload,
    createdBy: actor._id,
  });

  const userObj = newUser.toObject();
  delete userObj.password;
  delete userObj.refreshToken;
  return userObj;
};

const listUsersService = async (query, actor) => {
  const { role, isActive, includeDeleted, search, page = 1, limit = 20 } = query;
  const filter = {};

  if (actor.role === ROLES.ADMIN) {
    if (role && !ADMIN_MANAGED_ROLES.includes(role)) {
      throw createApiError(403, "Admin can only view SEO Manager and Author accounts");
    }
    filter.role = role || { $in: ADMIN_MANAGED_ROLES };
  } else if (role) {
    filter.role = role;
  }

  if (isActive !== undefined) {
    filter.isActive = isActive === "true";
  }

  if (!(includeDeleted === "true" && actor.role === ROLES.SUPER_ADMIN)) {
    filter.isDeleted = false;
  }

  if (search) {
    const safeSearch = escapeRegex(search);
    filter.$or = [
      { name: { $regex: safeSearch, $options: "i" } },
      { email: { $regex: safeSearch, $options: "i" } },
    ];
  }

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter)
      .select("-password -refreshToken")
      .populate("createdBy", "name email role")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    users,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getUserByIdService = async (userId, actor) => {
  const user = await User.findById(userId)
    .select("-password -refreshToken")
    .populate("createdBy", "name email role");

  if (!user || (user.isDeleted && actor.role !== ROLES.SUPER_ADMIN)) {
    throw createApiError(404, "User not found");
  }

  if (actor.role === ROLES.ADMIN && !ADMIN_MANAGED_ROLES.includes(user.role)) {
    throw createApiError(403, "Admin can only view SEO Manager and Author accounts");
  }

  return user;
};

const updateUserService = async (userId, updateData, actor) => {
  const user = await User.findById(userId).select("+refreshToken");
  if (!user || user.isDeleted) {
    throw createApiError(404, "User not found");
  }

  assertCanManageTargetRole(actor.role, user.role, "update");

  if (updateData.role !== undefined && updateData.role !== user.role) {
    assertCanManageTargetRole(actor.role, updateData.role, "assign role to");
    user.role = updateData.role;
    user.refreshToken = null;
  }

  if (updateData.name !== undefined) user.name = updateData.name;
  if (updateData.phone !== undefined) user.phone = updateData.phone;
  if (updateData.avatar !== undefined) user.avatar = updateData.avatar;
  if (updateData.bio !== undefined) user.bio = updateData.bio;

  if (updateData.socialLinks !== undefined) {
    const existingLinks = user.socialLinks?.toObject?.() || user.socialLinks || {};
    user.socialLinks = {
      ...existingLinks,
      ...updateData.socialLinks,
    };
  }

  if (updateData.password !== undefined) {
    user.password = updateData.password;
    user.refreshToken = null;
  }

  if (updateData.isActive !== undefined) {
    if (String(user._id) === String(actor._id) && !updateData.isActive) {
      throw createApiError(400, "You cannot deactivate your own account");
    }
    user.isActive = updateData.isActive;
    if (!updateData.isActive) {
      user.refreshToken = null;
    }
  }

  user.updatedBy = actor._id;
  await user.save();

  const userObj = user.toObject();
  delete userObj.password;
  delete userObj.refreshToken;
  return userObj;
};

const toggleUserStatusService = async (userId, isActive, actor) => {
  return updateUserService(userId, { isActive }, actor);
};

const softDeleteUserService = async (userId, actor) => {
  const user = await User.findById(userId);
  if (!user || user.isDeleted) {
    throw createApiError(404, "User not found");
  }

  if (String(user._id) === String(actor._id)) {
    throw createApiError(400, "You cannot delete your own account");
  }

  assertCanManageTargetRole(actor.role, user.role, "delete");

  user.isDeleted = true;
  user.isActive = false;
  user.deletedAt = new Date();
  user.refreshToken = null;
  user.updatedBy = actor._id;
  await user.save();

  return true;
};

const hardDeleteUserService = async (userId, actor) => {
  if (actor.role !== ROLES.SUPER_ADMIN) {
    throw createApiError(403, "Only Super Admin can permanently delete users");
  }

  const user = await User.findById(userId);
  if (!user) {
    throw createApiError(404, "User not found");
  }

  if (String(user._id) === String(actor._id)) {
    throw createApiError(400, "You cannot delete your own account");
  }

  if (user.role === ROLES.SUPER_ADMIN) {
    throw createApiError(403, "Cannot permanently delete a Super Admin account");
  }

  await user.deleteOne();
  return true;
};

module.exports = {
  createUserService,
  listUsersService,
  getUserByIdService,
  updateUserService,
  toggleUserStatusService,
  softDeleteUserService,
  hardDeleteUserService,
};