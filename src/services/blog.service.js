const { Blog } = require("../models/Blog.model");
const { User } = require("../models/User.model");
const { Category } = require("../models/Category.model");
const { SubCategory } = require("../models/SubCategory.model");
const { ROLES } = require("../constants/roles");
const { createApiError } = require("../utils/ApiError");
const {
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} = require("../utils/cloudinary");
const { generateUniqueSlug } = require("../utils/slugify");
const { extractContentImages } = require("../utils/contentImage");
const {
  validateCategorySelections,
  formatCategoriesInDoc,
} = require("../utils/categoryHelper");
const {
  consumeAuthorCreditAtomic,
  refundAuthorCredit,
} = require("./package.service");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const PUBLIC_AUTHOR_FIELDS = "name slug avatar bio socialLinks";
const INTERNAL_USER_FIELDS = "name slug email role avatar bio socialLinks";

const escapeRegex = (str = "") =>
  String(str)
    .slice(0, 100)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");


const getActiveAuthorIds = async () => {
  return User.find({
    isActive: true,
    isDeleted: { $ne: true },
  }).distinct("_id");
};

const sanitizePublicBlog = (doc) => {
  if (!doc) return null;
  const formatted = formatCategoriesInDoc(doc);
  const copy =
    typeof formatted.toObject === "function"
      ? formatted.toObject()
      : { ...formatted };

  delete copy.createdBy;
  delete copy.updatedBy;
  delete copy.guestEnquiryId;

  if (copy.authorType === "guest") {
    const rawGuest = copy.guestAuthor || {};
    const publicGuest = {
      name:
        rawGuest.showDetails === true && rawGuest.name?.trim()
          ? rawGuest.name.trim()
          : "Guest User",
    };

    if (rawGuest.showDetails === true && rawGuest.socialProfiles) {
      publicGuest.socialProfiles = {
        linkedin: rawGuest.socialProfiles.linkedin || "",
        twitter: rawGuest.socialProfiles.twitter || "",
        instagram: rawGuest.socialProfiles.instagram || "",
        facebook: rawGuest.socialProfiles.facebook || "",
        website: rawGuest.socialProfiles.website || "",
      };
    }

    if (rawGuest.showEmail === true && rawGuest.email) {
      publicGuest.email = rawGuest.email;
    }

    if (rawGuest.showPhone === true && rawGuest.phone) {
      publicGuest.phone = rawGuest.phone;
    }

    copy.guestAuthor = publicGuest;
  } else {
    delete copy.guestAuthor;
  }

  return copy;
};

const createBlogService = async (payload, file, currentUser) => {
  const validatedCategories = await validateCategorySelections(
    payload.categories
  );

  let authorType = "user";
  let author = currentUser._id;

  if (
    [ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(currentUser.role) &&
    payload.authorId
  ) {

    const targetUser = await User.findOne({
      _id: payload.authorId,
      isDeleted: { $ne: true },
      isActive: true,
    });
    if (!targetUser) {
      throw createApiError(
        404,
        "Selected author user not found or is deactivated"
      );
    }
    author = targetUser._id;
  }

  let featuredImage;
  let newlyUploadedPublicId = null;

  if (file) {
    const uploaded = await uploadBufferToCloudinary(
      file.buffer,
      "blogs/featured"
    );
    newlyUploadedPublicId = uploaded.publicId;
    featuredImage = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      altText: payload.featuredImageAlt || "",
      sizeOption: payload.featuredImageSize || "original",
    };
  } else if (payload.featuredImageUrl) {
    featuredImage = {
      url: payload.featuredImageUrl,
      publicId: null,
      altText: payload.featuredImageAlt || "",
      sizeOption: payload.featuredImageSize || "original",
    };
  } else {
    throw createApiError(400, "Featured image file or URL is required");
  }

  const contentImages = extractContentImages(payload.content);
  const rawSlugSource =
    payload.slug ||
    payload.title ||
    payload.metaTitle ||
    payload.shortDescription.split(" ").slice(0, 7).join(" ");
  const slug = await generateUniqueSlug(Blog, rawSlugSource);

  const status = payload.status || "draft";
  const finalMetaTitle = (payload.metaTitle || payload.title || "")
    .slice(0, 70)
    .trim();

  let consumedBucketId = null;
  let blog;

  try {
    if (currentUser.role === ROLES.AUTHOR) {
      consumedBucketId = await consumeAuthorCreditAtomic(currentUser._id);
    }

    blog = await Blog.create({
      title: payload.title,
      slug,
      categories: validatedCategories,
      shortDescription: payload.shortDescription,
      content: payload.content,
      featuredImage,
      contentImages,
      metaTitle: finalMetaTitle,
      focusKeyword: payload.focusKeyword || "",
      secondaryKeywords: payload.secondaryKeywords || [],
      metaDescription: payload.metaDescription || "",
      faqs: payload.faqs || [],
      authorType,
      author,
      source: "internal",
      status,
      publishedAt: status === "published" ? new Date() : null,
      createdBy: currentUser._id,
      updatedBy: currentUser._id,
    });
  } catch (error) {
    if (consumedBucketId) {
      await refundAuthorCredit(consumedBucketId);
    }
    if (newlyUploadedPublicId) {
      await deleteFromCloudinary(newlyUploadedPublicId);
    }
    throw error;
  }

  const populated = await Blog.findById(blog._id)
    .populate("categories.category", "name slug seoMeta")
    .populate("categories.subcategories", "name slug seoMeta")
    .populate("author", INTERNAL_USER_FIELDS)
    .populate("createdBy", "name email role");

  return formatCategoriesInDoc(populated);
};

const listBlogsService = async (query = {}, currentUser = null) => {
  const isPublic = !currentUser;
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = { isDeleted: { $ne: true } };

  const isPrivileged =
    currentUser &&
    [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER].includes(
      currentUser.role
    );

  if (isPublic) {
    filter.status = "published";
   
    const activeAuthorIds = await getActiveAuthorIds();
    filter.$and = [
      ...(filter.$and || []),
      {
        $or: [
          { authorType: "guest" },
          { authorType: "user", author: { $in: activeAuthorIds } },
        ],
      },
    ];
  } else if (currentUser.role === ROLES.AUTHOR) {
    filter.authorType = "user";
    filter.author = currentUser._id;
  }

  if (query.status && currentUser) {
    filter.status = query.status;
  }

  // Support both Category ObjectId and Slug
  if (query.category) {
    if (objectIdRegex.test(query.category)) {
      filter["categories.category"] = query.category;
    } else {
      const cat = await Category.findOne({
        slug: query.category.toLowerCase().trim(),
        isActive: true,
      })
        .select("_id")
        .lean();

      if (!cat) {
        return {
          blogs: [],
          pagination: { total: 0, page, limit, totalPages: 0 },
        };
      }
      filter["categories.category"] = cat._id;
    }
  }

  // Support both Subcategory ObjectId and Slug
  if (query.subcategory) {
    if (objectIdRegex.test(query.subcategory)) {
      filter["categories.subcategories"] = query.subcategory;
    } else {
      const subSlug = query.subcategory.toLowerCase().trim();
      const matchedSub = await SubCategory.findOne({
        slug: subSlug,
        isActive: true,
      })
        .select("_id")
        .lean();

      if (!matchedSub) {
        return {
          blogs: [],
          pagination: { total: 0, page, limit, totalPages: 0 },
        };
      }
      filter["categories.subcategories"] = matchedSub._id;
    }
  }

  if (query.authorId && (isPublic || isPrivileged)) {
    filter.authorType = "user";
    filter.author = query.authorId;
  }

  if (query.search) {
    const safeSearch = escapeRegex(query.search.trim());
    if (safeSearch) {
      filter.$or = [
        { title: { $regex: safeSearch, $options: "i" } },
        { metaTitle: { $regex: safeSearch, $options: "i" } },
        { focusKeyword: { $regex: safeSearch, $options: "i" } },
        { secondaryKeywords: { $regex: safeSearch, $options: "i" } },
        { shortDescription: { $regex: safeSearch, $options: "i" } },
      ];
    }
  }

  let listQuery = Blog.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate("categories.category", "name slug seoMeta")
    .populate("categories.subcategories", "name slug seoMeta");

  if (isPublic) {
    // Email/phone are filtered safely inside sanitizePublicBlog based on showEmail/showPhone flags
    listQuery = listQuery
      .select("-createdBy -updatedBy -guestEnquiryId")
      .populate("author", PUBLIC_AUTHOR_FIELDS);
  } else {
    listQuery = listQuery
      .populate("author", INTERNAL_USER_FIELDS)
      .populate("createdBy", "name email role");
  }

  const [blogs, total] = await Promise.all([
    listQuery.lean(),
    Blog.countDocuments(filter),
  ]);

  return {
    blogs: blogs.map((doc) =>
      isPublic ? sanitizePublicBlog(doc) : formatCategoriesInDoc(doc)
    ),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

// Dedicated Public Blog Detail Service (no drafts, conditional guest PII)
const getPublicBlogByIdOrSlugService = async (identifier) => {
  const isObjectId = objectIdRegex.test(identifier);
  const filter = {
    ...(isObjectId ? { _id: identifier } : { slug: identifier }),
    status: "published",
    isDeleted: { $ne: true },
  };

  const blog = await Blog.findOne(filter)
    .select("-createdBy -updatedBy -guestEnquiryId")
    .populate("categories.category", "name slug seoMeta")
    .populate("categories.subcategories", "name slug seoMeta")
    .populate({
      path: "author",
      match: { isActive: true, isDeleted: { $ne: true } },
      select: PUBLIC_AUTHOR_FIELDS,
    })
    .lean();

  // ✅ Return 404 if blog doesn't exist or its registered author is deactivated/deleted
  if (!blog || (blog.authorType === "user" && !blog.author)) {
    throw createApiError(404, "Blog not found");
  }

  return sanitizePublicBlog(blog);
};

// Protected Blog Detail Service (with Author ownership check)
const getBlogByIdOrSlugService = async (identifier, currentUser) => {
  const isObjectId = objectIdRegex.test(identifier);
  const filter = {
    ...(isObjectId ? { _id: identifier } : { slug: identifier }),
    isDeleted: { $ne: true },
  };

  const blog = await Blog.findOne(filter)
    .populate("categories.category", "name slug seoMeta")
    .populate("categories.subcategories", "name slug seoMeta")
    .populate("author", INTERNAL_USER_FIELDS)
    .populate("createdBy", "name email role")
    .populate("updatedBy", "name email role");

  if (!blog) {
    throw createApiError(404, "Blog not found");
  }

  if (currentUser?.role === ROLES.AUTHOR) {
    const isOwner =
      blog.authorType === "user" &&
      blog.author &&
      String(blog.author._id || blog.author) === String(currentUser._id);

    if (!isOwner) {
      throw createApiError(403, "You do not have permission to view this blog");
    }
  }

  return formatCategoriesInDoc(blog);
};

const updateBlogService = async (blogId, updates = {}, file, currentUser) => {
  const blog = await Blog.findOne({ _id: blogId, isDeleted: { $ne: true } });
  if (!blog) {
    throw createApiError(404, "Blog not found");
  }

  if (currentUser.role === ROLES.AUTHOR) {
    const isOwner =
      blog.authorType === "user" &&
      blog.author &&
      blog.author.toString() === currentUser._id.toString();
    if (!isOwner) {
      throw createApiError(403, "You can only update your own blogs");
    }
  }

  if (updates.categories !== undefined) {
    blog.categories = await validateCategorySelections(updates.categories);
  }

  if ([ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(currentUser.role)) {
    if (updates.authorType === "guest") {
      blog.authorType = "guest";
      blog.author = null;
    } else if (updates.authorId) {
   
      const targetUser = await User.findOne({
        _id: updates.authorId,
        isDeleted: { $ne: true },
        isActive: true,
      });
      if (!targetUser) {
        throw createApiError(
          404,
          "Selected author user not found or is deactivated"
        );
      }
      blog.authorType = "user";
      blog.author = targetUser._id;
    }
  }

  let oldPublicIdToDelete = null;
  let newlyUploadedPublicId = null;

  if (file) {
    const uploaded = await uploadBufferToCloudinary(
      file.buffer,
      "blogs/featured"
    );
    newlyUploadedPublicId = uploaded.publicId;
    if (blog.featuredImage?.publicId) {
      oldPublicIdToDelete = blog.featuredImage.publicId;
    }
    blog.featuredImage = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      altText: updates.featuredImageAlt ?? blog.featuredImage.altText,
      sizeOption: updates.featuredImageSize ?? blog.featuredImage.sizeOption,
    };
  } else if (updates.featuredImageUrl) {
    if (blog.featuredImage?.publicId) {
      oldPublicIdToDelete = blog.featuredImage.publicId;
    }
    blog.featuredImage = {
      url: updates.featuredImageUrl,
      publicId: null,
      altText: updates.featuredImageAlt ?? blog.featuredImage.altText,
      sizeOption: updates.featuredImageSize ?? blog.featuredImage.sizeOption,
    };
  } else {
    if (updates.featuredImageAlt !== undefined) {
      blog.featuredImage.altText = updates.featuredImageAlt;
    }
    if (updates.featuredImageSize !== undefined) {
      blog.featuredImage.sizeOption = updates.featuredImageSize;
    }
  }

  if (updates.title !== undefined) blog.title = updates.title;
  if (updates.shortDescription !== undefined) {
    blog.shortDescription = updates.shortDescription;
  }
  if (updates.content !== undefined) {
    blog.content = updates.content;
    blog.contentImages = extractContentImages(updates.content);
  }
  if (updates.metaTitle !== undefined) blog.metaTitle = updates.metaTitle;
  if (updates.focusKeyword !== undefined) {
    blog.focusKeyword = updates.focusKeyword;
  }
  if (updates.secondaryKeywords !== undefined) {
    blog.secondaryKeywords = updates.secondaryKeywords;
  }
  if (updates.metaDescription !== undefined) {
    blog.metaDescription = updates.metaDescription;
  }
  if (updates.faqs !== undefined) blog.faqs = updates.faqs;

  if (updates.slug) {
    blog.slug = await generateUniqueSlug(Blog, updates.slug, blog._id);
  }

  if (updates.status) {
    blog.status = updates.status;
    if (updates.status === "published" && !blog.publishedAt) {
      blog.publishedAt = new Date();
    }
  }

  blog.updatedBy = currentUser._id;

  try {
    await blog.save();
  } catch (error) {
    if (newlyUploadedPublicId) {
      await deleteFromCloudinary(newlyUploadedPublicId);
    }
    throw error;
  }

  if (oldPublicIdToDelete) {
    await deleteFromCloudinary(oldPublicIdToDelete);
  }

  const populated = await Blog.findById(blog._id)
    .populate("categories.category", "name slug seoMeta")
    .populate("categories.subcategories", "name slug seoMeta")
    .populate("author", INTERNAL_USER_FIELDS)
    .populate("createdBy", "name email role")
    .populate("updatedBy", "name email role");

  return formatCategoriesInDoc(populated);
};

const softDeleteBlogService = async (blogId, currentUser) => {
  const blog = await Blog.findOne({ _id: blogId, isDeleted: { $ne: true } });
  if (!blog) {
    throw createApiError(404, "Blog not found");
  }

  blog.isDeleted = true;
  blog.deletedAt = new Date();
  blog.updatedBy = currentUser._id;
  await blog.save();

  return blog;
};

const getLatestBlogsService = async (query = {}) => {
  const limit = Math.min(20, Math.max(1, Number(query.limit) || 6));

  const activeAuthorIds = await getActiveAuthorIds();
  const filter = {
    status: "published",
    isDeleted: { $ne: true },
    $or: [
      { authorType: "guest" },
      { authorType: "user", author: { $in: activeAuthorIds } },
    ],
  };

  if (query.excludeSlug) {
    filter.slug = { $ne: query.excludeSlug.toLowerCase().trim() };
  }

  if (query.category) {
    if (objectIdRegex.test(query.category)) {
      filter["categories.category"] = query.category;
    } else {
      const cat = await Category.findOne({
        slug: query.category.toLowerCase().trim(),
        isActive: true,
      })
        .select("_id")
        .lean();

      if (!cat) return [];
      filter["categories.category"] = cat._id;
    }
  }

  const blogs = await Blog.find(filter)
    .sort({ publishedAt: -1, createdAt: -1 })
    .limit(limit)
    .select(
      "title metaTitle slug shortDescription featuredImage categories authorType author guestAuthor.showDetails guestAuthor.name publishedAt"
    )
    .populate("categories.category", "name slug seoMeta")
    .populate("categories.subcategories", "name slug seoMeta")
    .populate("author", "name slug role avatar")
    .lean();

  return blogs.map((doc) => {
    const formatted = formatCategoriesInDoc(doc);

    const author =
      formatted.authorType === "guest" || !formatted.author
        ? {
            type: "guest",
            name:
              formatted.guestAuthor?.showDetails === true &&
              formatted.guestAuthor?.name?.trim()
                ? formatted.guestAuthor.name.trim()
                : "Guest User",
            avatar: "",
          }
        : {
            type: "user",
            name: formatted.author.name || "Team",
            slug: formatted.author.slug || "",
            avatar: formatted.author.avatar || "",
          };

    return {
      _id: formatted._id,
      title: formatted.title || formatted.metaTitle || "",
      slug: formatted.slug,
      shortDescription: formatted.shortDescription,
      featuredImage: {
        url: formatted.featuredImage?.url || "",
        altText: formatted.featuredImage?.altText || "",
      },
      categories: formatted.categories,
      author,
      publishedAt: formatted.publishedAt,
    };
  });
};

module.exports = {
  createBlogService,
  listBlogsService,
  getPublicBlogByIdOrSlugService,
  getBlogByIdOrSlugService,
  updateBlogService,
  softDeleteBlogService,
  getLatestBlogsService,
};