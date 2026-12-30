const { User } = require("../models/User.model");
const { Blog } = require("../models/Blog.model");
const { AuthorPackageHistory } = require("../models/AuthorPackageHistory.model");
const { createApiError } = require("../utils/ApiError");
const { ROLES } = require("../constants/roles");
const {
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} = require("../utils/cloudinary");
const {
  getAuthorQuotaService,
  getBulkAuthorQuotasService,
} = require("./package.service");
const { formatCategoriesInDoc } = require("../utils/categoryHelper");
const { generateUniqueSlug } = require("../utils/slugify");

const ADMIN_MANAGED_ROLES = [ROLES.SEO_MANAGER, ROLES.AUTHOR];
const PUBLIC_PROFILE_ROLES = [
  ROLES.AUTHOR,
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.SEO_MANAGER,
];

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const extractCloudinaryPublicId = (url) => {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com")) {
    return null;
  }
  const match = url.match(/\/upload\/(?:v\d+\/)?([^\.]+)/);
  return match ? match[1] : null;
};

const toCleanSlug = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

const resolveUniqueAuthorSlug = async (rawValue, excludeUserId = null) => {
  const cleanSlug = toCleanSlug(rawValue);
  if (!cleanSlug) {
    throw createApiError(400, "Please provide a valid slug");
  }

  const query = { slug: cleanSlug };
  if (excludeUserId) {
    query._id = { $ne: excludeUserId };
  }

  const existing = await User.findOne(query).select("_id").lean();
  if (existing) {
    throw createApiError(
      409,
      `Slug '${cleanSlug}' already exists. Please enter a different custom slug.`
    );
  }

  return cleanSlug;
};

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

// -------------------- INTERNAL USERS --------------------

const createUserService = async (payload, file, actor) => {
  if (payload.role === ROLES.AUTHOR) {
    throw createApiError(
      400,
      "Use /api/v1/users/authors/create or approve an author enquiry to create authors"
    );
  }

  assertCanManageTargetRole(actor.role, payload.role, "create");

  const existingUser = await User.findOne({ email: payload.email }).select("_id");
  if (existingUser) {
    throw createApiError(409, "A user with this email already exists");
  }

  const slug = payload.slug?.trim()
    ? await resolveUniqueAuthorSlug(payload.slug)
    : await generateUniqueSlug(User, payload.name);

  let avatarUrl = payload.avatar || "";
  let uploadedPublicId = null;

  if (file) {
    const uploaded = await uploadBufferToCloudinary(
      file.buffer,
      "users/avatars"
    );
    uploadedPublicId = uploaded.publicId;
    avatarUrl = uploaded.url;
  }

  try {
    const newUser = await User.create({
      ...payload,
      slug,
      avatar: avatarUrl,
      createdBy: actor._id,
    });

    const userObj = newUser.toObject();
    delete userObj.password;
    delete userObj.refreshToken;
    return userObj;
  } catch (error) {
    if (uploadedPublicId) {
      await deleteFromCloudinary(uploadedPublicId).catch(() => {});
    }
    throw error;
  }
};

const listUsersService = async (query, actor) => {
  const { role, isActive, includeDeleted, search, page = 1, limit = 20 } = query;
  const filter = {};

  if (actor.role === ROLES.ADMIN) {
    if (role && !ADMIN_MANAGED_ROLES.includes(role)) {
      throw createApiError(
        403,
        "Admin can only view SEO Manager and Author accounts"
      );
    }
    filter.role = role || { $in: ADMIN_MANAGED_ROLES };
  } else if (role) {
    filter.role = role;
  }

  if (isActive !== undefined) filter.isActive = isActive === "true";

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
    throw createApiError(
      403,
      "Admin can only view SEO Manager and Author accounts"
    );
  }

  return user;
};

const updateUserService = async (userId, updateData, actor) => {
  const user = await User.findById(userId).select("+refreshToken");
  if (!user || user.isDeleted) {
    throw createApiError(404, "User not found");
  }

  if (user.role === ROLES.AUTHOR) {
    throw createApiError(
      400,
      "Use /api/v1/admin/users/authors/update/:id to update author accounts"
    );
  }

  assertCanManageTargetRole(actor.role, user.role, "update");

  if (updateData.role !== undefined && updateData.role !== user.role) {
    assertCanManageTargetRole(actor.role, updateData.role, "assign role to");
    user.role = updateData.role;
    user.refreshToken = null;
  }

  if (updateData.slug !== undefined && updateData.slug.trim() !== "") {
    const nextSlug = toCleanSlug(updateData.slug);
    if (nextSlug !== user.slug) {
      user.slug = await resolveUniqueAuthorSlug(nextSlug, user._id);
    }
  }

  if (updateData.name !== undefined) user.name = updateData.name;
  if (updateData.phone !== undefined) user.phone = updateData.phone;
  if (updateData.avatar !== undefined) user.avatar = updateData.avatar;
  if (updateData.bio !== undefined) user.bio = updateData.bio;

  if (updateData.socialLinks !== undefined) {
    const existingLinks =
      user.socialLinks?.toObject?.() || user.socialLinks || {};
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

// -------------------- DEDICATED AUTHORS --------------------

const createAuthorService = async (payload, file, actor) => {
  assertCanManageTargetRole(actor.role, ROLES.AUTHOR, "create");

  const existingUser = await User.findOne({ email: payload.email }).select("_id");
  if (existingUser) {
    throw createApiError(409, "A user with this email already exists");
  }

  const rawSlugSource = payload.slug?.trim() || payload.name;
  const slug = await resolveUniqueAuthorSlug(rawSlugSource);

  let avatarUrl = payload.avatar || "";
  let uploadedPublicId = null;

  if (file) {
    const uploaded = await uploadBufferToCloudinary(
      file.buffer,
      "authors/avatars"
    );
    uploadedPublicId = uploaded.publicId;
    avatarUrl = uploaded.url;
  }

  try {
    const newAuthor = await User.create({
      name: payload.name,
      slug,
      email: payload.email,
      phone: payload.phone || "",
      password: payload.password,
      role: ROLES.AUTHOR,
      userType: payload.userType,
      avatar: avatarUrl,
      bio: payload.bio || "",
      socialLinks: payload.socialLinks || {},
      freelancerProfiles:
        payload.userType === "freelancer"
          ? payload.freelancerProfiles || {}
          : { upwork: "", fiverr: "", freelancer: "" },
      companyDetails:
        payload.userType === "company"
          ? payload.companyDetails || {}
          : { companyName: "", websiteUrl: "", position: "" },
      isActive: true,
      createdBy: actor._id,
      updatedBy: actor._id,
    });

    const authorObj = newAuthor.toObject();
    delete authorObj.password;
    delete authorObj.refreshToken;
    return authorObj;
  } catch (error) {
    if (uploadedPublicId) {
      await deleteFromCloudinary(uploadedPublicId).catch(() => {});
    }
    throw error;
  }
};

const listAuthorsService = async (query, actor) => {
  const {
    userType,
    isActive,
    includeDeleted,
    search,
    page = 1,
    limit = 20,
  } = query;

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

  const filter = { role: ROLES.AUTHOR };

  if (userType) filter.userType = userType;
  if (isActive !== undefined) filter.isActive = isActive === "true";

  if (!(includeDeleted === "true" && actor.role === ROLES.SUPER_ADMIN)) {
    filter.isDeleted = false;
  }

  if (search) {
    const safeSearch = escapeRegex(search);
    filter.$or = [
      { name: { $regex: safeSearch, $options: "i" } },
      { email: { $regex: safeSearch, $options: "i" } },
      { "companyDetails.companyName": { $regex: safeSearch, $options: "i" } },
    ];
  }

  const skip = (pageNum - 1) * limitNum;
  const [authors, total] = await Promise.all([
    User.find(filter)
      .select("-password -refreshToken")
      .populate("createdBy", "name email role")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    User.countDocuments(filter),
  ]);

  const authorIds = authors.map((author) => author._id);
  const quotaMap = await getBulkAuthorQuotasService(authorIds);

  const authorsWithQuota = authors.map((author) => ({
    ...author,
    quota: quotaMap.get(String(author._id)) || {
      availablePostCredits: 0,
      oneTimeCredits: 0,
      subscriptionCredits: 0,
      canPost: false,
      activeBuckets: [],
    },
  }));

  return {
    authors: authorsWithQuota,
    pagination: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};

const getAuthorByIdService = async (authorId, actor) => {
  const author = await User.findOne({
    _id: authorId,
    role: ROLES.AUTHOR,
  })
    .select("-password -refreshToken")
    .populate("createdBy", "name email role")
    .lean();

  if (!author || (author.isDeleted && actor.role !== ROLES.SUPER_ADMIN)) {
    throw createApiError(404, "Author not found");
  }

  const quota = await getAuthorQuotaService(author._id);

  return {
    ...author,
    quota,
  };
};

const updateAuthorService = async (authorId, updateData, file, actor) => {
  const author = await User.findOne({
    _id: authorId,
    role: ROLES.AUTHOR,
  }).select("+refreshToken");

  if (!author || author.isDeleted) {
    throw createApiError(404, "Author not found");
  }

  assertCanManageTargetRole(actor.role, author.role, "update");

  if (updateData.slug !== undefined && updateData.slug.trim() !== "") {
    const nextSlug = toCleanSlug(updateData.slug);
    if (nextSlug !== author.slug) {
      author.slug = await resolveUniqueAuthorSlug(nextSlug, author._id);
    }
  }

  const oldAvatarUrl = author.avatar || "";
  const oldPublicId = extractCloudinaryPublicId(oldAvatarUrl);
  let newUploadedPublicId = null;
  let avatarChanged = false;

  if (file) {
    const uploaded = await uploadBufferToCloudinary(
      file.buffer,
      "authors/avatars"
    );
    newUploadedPublicId = uploaded.publicId;
    author.avatar = uploaded.url;
    avatarChanged = true;
  } else if (updateData.avatar !== undefined && updateData.avatar !== oldAvatarUrl) {
    author.avatar = updateData.avatar;
    avatarChanged = true;
  }

  if (updateData.name !== undefined) author.name = updateData.name;
  if (updateData.phone !== undefined) author.phone = updateData.phone;
  if (updateData.bio !== undefined) author.bio = updateData.bio;

  if (updateData.userType !== undefined) {
    author.userType = updateData.userType;
    if (updateData.userType === "individual") {
      author.freelancerProfiles = { upwork: "", fiverr: "", freelancer: "" };
      author.companyDetails = { companyName: "", websiteUrl: "", position: "" };
    } else if (updateData.userType === "freelancer") {
      author.companyDetails = { companyName: "", websiteUrl: "", position: "" };
    } else if (updateData.userType === "company") {
      author.freelancerProfiles = { upwork: "", fiverr: "", freelancer: "" };
    }
  }

  if (updateData.socialLinks !== undefined) {
    const existingLinks =
      author.socialLinks?.toObject?.() || author.socialLinks || {};
    const mergedLinks = { ...existingLinks, ...updateData.socialLinks };
    const filledCount = Object.values(mergedLinks).filter(
      (url) => typeof url === "string" && url.trim() !== ""
    ).length;

    if (filledCount < 2) {
      if (newUploadedPublicId) {
        await deleteFromCloudinary(newUploadedPublicId).catch(() => {});
      }
      throw createApiError(400, "Author must have at least 2 social profile URLs");
    }
    author.socialLinks = mergedLinks;
  }

  if (updateData.freelancerProfiles !== undefined) {
    const existingFreelancer =
      author.freelancerProfiles?.toObject?.() || author.freelancerProfiles || {};
    author.freelancerProfiles = {
      ...existingFreelancer,
      ...updateData.freelancerProfiles,
    };
  }

  if (updateData.companyDetails !== undefined) {
    const existingCompany =
      author.companyDetails?.toObject?.() || author.companyDetails || {};
    author.companyDetails = {
      ...existingCompany,
      ...updateData.companyDetails,
    };
  }

  if (updateData.password !== undefined) {
    author.password = updateData.password;
    author.refreshToken = null;
  }

  if (updateData.isActive !== undefined) {
    author.isActive = updateData.isActive;
    if (!updateData.isActive) {
      author.refreshToken = null;
    }
  }

  author.updatedBy = actor._id;

  try {
    await author.save();
  } catch (error) {
    if (newUploadedPublicId) {
      await deleteFromCloudinary(newUploadedPublicId).catch(() => {});
    }
    throw error;
  }

  if (avatarChanged && oldPublicId && oldPublicId !== newUploadedPublicId) {
    await deleteFromCloudinary(oldPublicId).catch(() => {});
  }

  const authorObj = author.toObject();
  delete authorObj.password;
  delete authorObj.refreshToken;
  return authorObj;
};

// -------------------- PUBLIC AUTHOR PROFILE (SLUG ONLY) --------------------

const getPublicAuthorProfileService = async (slug) => {
  const cleanSlug = toCleanSlug(slug);

  const author = await User.findOne({
    slug: cleanSlug,
    role: { $in: PUBLIC_PROFILE_ROLES },
    isActive: true,
    isDeleted: { $ne: true },
  })
    .select(
      "name slug avatar bio userType role socialLinks freelancerProfiles companyDetails createdAt"
    )
    .lean();

  if (!author) {
    throw createApiError(404, "Author profile not found");
  }

  const totalPublishedBlogs = await Blog.countDocuments({
    authorType: "user",
    author: author._id,
    status: "published",
    isDeleted: { $ne: true },
  });

  return {
    author,
    stats: {
      totalPublishedBlogs,
    },
  };
};

const getPublicAuthorBlogsService = async (slug, query = {}) => {
  const cleanSlug = toCleanSlug(slug);
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 12));
  const skip = (page - 1) * limit;

  const author = await User.findOne({
    slug: cleanSlug,
    role: { $in: PUBLIC_PROFILE_ROLES },
    isActive: true,
    isDeleted: { $ne: true },
  })
    .select("_id")
    .lean();

  if (!author) {
    throw createApiError(404, "Author not found");
  }

  // Includes both own blogs AND guest blogs assigned to this user
  const filter = {
    authorType: "user",
    author: author._id,
    status: "published",
    isDeleted: { $ne: true },
  };

  const [blogs, total] = await Promise.all([
    Blog.find(filter)
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select(
        "title metaTitle slug shortDescription featuredImage categories publishedAt"
      )
      .populate("categories.category", "name slug seoMeta")
      .populate("categories.subcategories", "name slug seoMeta")
      .lean(),
    Blog.countDocuments(filter),
  ]);

  return {
    blogs: blogs.map(formatCategoriesInDoc),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// -------------------- SHARED STATUS & DELETE --------------------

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

  const [hasBlogs, hasPackageHistory] = await Promise.all([
    Blog.exists({ author: userId }),
    AuthorPackageHistory.exists({ author: userId }),
  ]);

  if (hasBlogs || hasPackageHistory) {
    throw createApiError(
      409,
      "Cannot permanently delete user because blogs or package history exist for this account. Use soft delete instead."
    );
  }

  const oldPublicId = extractCloudinaryPublicId(user.avatar);
  await user.deleteOne();

  if (oldPublicId) {
    await deleteFromCloudinary(oldPublicId).catch(() => {});
  }

  return true;
};

module.exports = {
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
};