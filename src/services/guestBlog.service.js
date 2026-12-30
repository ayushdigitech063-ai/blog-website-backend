const { GuestBlogEnquiry } = require("../models/GuestBlogEnquiry.model");
const { Blog } = require("../models/Blog.model");
const { User } = require("../models/User.model");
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

const ALLOWED_GUEST_BLOG_AUTHOR_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.ADMIN,
  ROLES.SEO_MANAGER,
];

const EMPTY_SOCIAL_PROFILES = {
  linkedin: "",
  twitter: "",
  instagram: "",
  facebook: "",
  website: "",
};

const escapeRegex = (str = "") =>
  String(str)
    .slice(0, 100)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const resolveFeaturedImage = async ({ file, url, altText, sizeOption }) => {
  if (file) {
    const uploaded = await uploadBufferToCloudinary(
      file.buffer,
      "blogs/featured"
    );
    return {
      url: uploaded.url,
      publicId: uploaded.publicId,
      altText: altText || "",
      sizeOption: sizeOption || "original",
    };
  }

  if (url) {
    return {
      url,
      publicId: null,
      altText: altText || "",
      sizeOption: sizeOption || "original",
    };
  }

  throw createApiError(400, "Featured image file or URL is required");
};

const submitGuestBlogService = async (payload, file) => {
  const validatedCategories = await validateCategorySelections(
    payload.categories
  );

  const featuredImage = await resolveFeaturedImage({
    file,
    url: payload.featuredImageUrl,
    altText: payload.featuredImageAlt,
    sizeOption: payload.featuredImageSize,
  });

  const contentImages = extractContentImages(payload.content);
  const finalMetaTitle = (payload.metaTitle || "").slice(0, 70).trim();

  let enquiry;
  try {
    enquiry = await GuestBlogEnquiry.create({
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      title: payload.title || finalMetaTitle || "",
      categories: validatedCategories,
      shortDescription: payload.shortDescription,
      content: payload.content,
      featuredImage,
      contentImages,
      metaTitle: finalMetaTitle,
      focusKeyword: payload.focusKeyword || "",
      secondaryKeywords: payload.secondaryKeywords || [],
      suggestedSlug: payload.suggestedSlug || "",
      metaDescription: payload.metaDescription || "",
      faqs: payload.faqs || [],
      agreedToTerms: true,
      status: "pending",
    });
  } catch (error) {
    if (featuredImage.publicId) {
      await deleteFromCloudinary(featuredImage.publicId).catch(() => {});
    }
    throw error;
  }

  const populated = await GuestBlogEnquiry.findById(enquiry._id)
    .populate("categories.category", "name slug seoMeta")
    .populate("categories.subcategories", "name slug seoMeta");

  return formatCategoriesInDoc(populated);
};

const listGuestBlogEnquiriesService = async (query = {}) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.category) filter["categories.category"] = query.category;
  if (query.subcategory) filter["categories.subcategories"] = query.subcategory;
  if (query.search) {
    const safeSearch = escapeRegex(query.search.trim());
    if (safeSearch) {
      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
        { title: { $regex: safeSearch, $options: "i" } },
        { metaTitle: { $regex: safeSearch, $options: "i" } },
        { focusKeyword: { $regex: safeSearch, $options: "i" } },
        { secondaryKeywords: { $regex: safeSearch, $options: "i" } },
        { shortDescription: { $regex: safeSearch, $options: "i" } },
      ];
    }
  }

  const [enquiries, total] = await Promise.all([
    GuestBlogEnquiry.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("categories.category", "name slug seoMeta")
      .populate("categories.subcategories", "name slug seoMeta")
      .populate("reviewedBy", "name email role")
      .populate("publishedBlogId", "slug status"),
    GuestBlogEnquiry.countDocuments(filter),
  ]);

  return {
    enquiries: enquiries.map(formatCategoriesInDoc),
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getGuestBlogEnquiryByIdService = async (id) => {
  const enquiry = await GuestBlogEnquiry.findById(id)
    .populate("categories.category", "name slug seoMeta")
    .populate("categories.subcategories", "name slug seoMeta")
    .populate("reviewedBy", "name email role")
    .populate("publishedBlogId", "slug status");

  if (!enquiry) {
    throw createApiError(404, "Guest blog enquiry not found");
  }
  return formatCategoriesInDoc(enquiry);
};

const approveGuestBlogEnquiryService = async (
  enquiryId,
  updates = {},
  file,
  adminUser
) => {
  const existingBeforeLock = await GuestBlogEnquiry.findById(enquiryId)
    .select("status")
    .lean();

  if (!existingBeforeLock) {
    throw createApiError(404, "Guest blog enquiry not found");
  }

  const previousStatus = existingBeforeLock.status;

  if (previousStatus === "approved" || previousStatus === "processing") {
    throw createApiError(
      409,
      previousStatus === "approved"
        ? "This enquiry has already been approved"
        : "This enquiry is currently being processed"
    );
  }

  const enquiry = await GuestBlogEnquiry.findOneAndUpdate(
    { _id: enquiryId, status: previousStatus },
    { $set: { status: "processing" } },
    { new: true }
  );

  if (!enquiry) {
    throw createApiError(409, "This enquiry has already been processed");
  }

  let newlyUploadedPublicId = null;
  let oldPublicIdToDelete = null;

  try {
    const finalCategories = updates.categories
      ? await validateCategorySelections(updates.categories)
      : enquiry.categories;

    let featuredImage = { ...enquiry.featuredImage.toObject() };
    if (file) {
      const uploaded = await uploadBufferToCloudinary(
        file.buffer,
        "blogs/featured"
      );
      newlyUploadedPublicId = uploaded.publicId;
      if (featuredImage.publicId) {
        oldPublicIdToDelete = featuredImage.publicId;
      }
      featuredImage = {
        url: uploaded.url,
        publicId: uploaded.publicId,
        altText: updates.featuredImageAlt ?? featuredImage.altText,
        sizeOption: updates.featuredImageSize ?? featuredImage.sizeOption,
      };
    } else if (updates.featuredImageUrl) {
      if (featuredImage.publicId) {
        oldPublicIdToDelete = featuredImage.publicId;
      }
      featuredImage = {
        url: updates.featuredImageUrl,
        publicId: null,
        altText: updates.featuredImageAlt ?? featuredImage.altText,
        sizeOption: updates.featuredImageSize ?? featuredImage.sizeOption,
      };
    } else {
      if (updates.featuredImageAlt !== undefined) {
        featuredImage.altText = updates.featuredImageAlt;
      }
      if (updates.featuredImageSize !== undefined) {
        featuredImage.sizeOption = updates.featuredImageSize;
      }
    }

    const finalContent = updates.content ?? enquiry.content;
    const finalContentImages = extractContentImages(finalContent);
    const finalMetaTitle = (updates.metaTitle ?? enquiry.metaTitle ?? "")
      .slice(0, 70)
      .trim();
    const finalTitle = updates.title || enquiry.title || finalMetaTitle || "";
    const finalShortDescription =
      updates.shortDescription ?? enquiry.shortDescription;

    const rawSlugSource =
      updates.slug ||
      enquiry.suggestedSlug ||
      finalTitle ||
      finalMetaTitle ||
      finalShortDescription.split(" ").slice(0, 7).join(" ");

    const slug = await generateUniqueSlug(Blog, rawSlugSource);

    // Author Assignment Decision
    let authorType = "guest";
    let author = null;

    // Keep enquiry contact details stored internally for admin audit
    const guestAuthor = {
      showDetails: false,
      showEmail: false,
      showPhone: false,
      name: "Guest User",
      email: enquiry.email,
      phone: enquiry.phone,
      socialProfiles: { ...EMPTY_SOCIAL_PROFILES },
    };

    const providedAuthorId =
      typeof updates.authorId === "string" && updates.authorId.trim() !== ""
        ? updates.authorId.trim()
        : null;

    if (providedAuthorId) {
      // SCENARIO 1: Internal author assigned (SUPER_ADMIN / ADMIN / SEO_MANAGER only)
      const targetUser = await User.findOne({
        _id: providedAuthorId,
        isActive: true,
        isDeleted: { $ne: true },
      })
        .select("_id role")
        .lean();

      if (!targetUser) {
        throw createApiError(404, "Selected author user not found or inactive");
      }

      if (!ALLOWED_GUEST_BLOG_AUTHOR_ROLES.includes(targetUser.role)) {
        throw createApiError(
          400,
          "Only Super Admin, Admin, or SEO Manager can be assigned as author for a guest blog"
        );
      }

      authorType = "user";
      author = targetUser._id;
      // Guardrail: When internal author is assigned, guest public display stays disabled
      guestAuthor.showDetails = false;
      guestAuthor.showEmail = false;
      guestAuthor.showPhone = false;
      guestAuthor.name = "Guest User";
      guestAuthor.socialProfiles = { ...EMPTY_SOCIAL_PROFILES };
    } else {
      // SCENARIO 2: No internal author selected -> Publish as Guest User
      const showDetails = updates.showGuestAuthorDetails === true;
      guestAuthor.showDetails = showDetails;
      guestAuthor.showEmail = updates.showGuestEmail === true;
      guestAuthor.showPhone = updates.showGuestPhone === true;

      if (showDetails) {
        const customName = updates.guestAuthorName?.trim() || "";
        guestAuthor.name = customName || enquiry.name || "Guest User";
        guestAuthor.socialProfiles = {
          linkedin: updates.guestSocialProfiles?.linkedin?.trim() || "",
          twitter: updates.guestSocialProfiles?.twitter?.trim() || "",
          instagram: updates.guestSocialProfiles?.instagram?.trim() || "",
          facebook: updates.guestSocialProfiles?.facebook?.trim() || "",
          website: updates.guestSocialProfiles?.website?.trim() || "",
        };
      } else {
        guestAuthor.name = "Guest User";
        guestAuthor.socialProfiles = { ...EMPTY_SOCIAL_PROFILES };
      }
    }

    const status = updates.status || "published";

    const blog = await Blog.create({
      title: finalTitle,
      slug,
      categories: finalCategories,
      shortDescription: finalShortDescription,
      content: finalContent,
      featuredImage,
      contentImages: finalContentImages,
      metaTitle: (finalMetaTitle || finalTitle || "").slice(0, 70).trim(),
      focusKeyword: updates.focusKeyword ?? enquiry.focusKeyword,
      secondaryKeywords: updates.secondaryKeywords ?? enquiry.secondaryKeywords,
      metaDescription: updates.metaDescription ?? enquiry.metaDescription,
      faqs: updates.faqs ?? enquiry.faqs,
      authorType,
      author,
      guestAuthor,
      source: "guest",
      guestEnquiryId: enquiry._id,
      status,
      publishedAt: status === "published" ? new Date() : null,
      createdBy: adminUser._id,
      updatedBy: adminUser._id,
    });

    enquiry.status = "approved";
    enquiry.reviewedBy = adminUser._id;
    enquiry.reviewedAt = new Date();
    enquiry.publishedBlogId = blog._id;
    await enquiry.save();

    if (oldPublicIdToDelete) {
      await deleteFromCloudinary(oldPublicIdToDelete).catch(() => {});
    }

    const [populatedEnquiry, populatedBlog] = await Promise.all([
      GuestBlogEnquiry.findById(enquiry._id)
        .populate("categories.category", "name slug seoMeta")
        .populate("categories.subcategories", "name slug seoMeta")
        .populate("reviewedBy", "name email role")
        .populate("publishedBlogId", "slug status"),
      Blog.findById(blog._id)
        .populate("categories.category", "name slug seoMeta")
        .populate("categories.subcategories", "name slug seoMeta")
        .populate("author", "name slug email role avatar bio socialLinks"),
    ]);

    return {
      enquiry: formatCategoriesInDoc(populatedEnquiry),
      blog: formatCategoriesInDoc(populatedBlog),
    };
  } catch (error) {
    if (newlyUploadedPublicId) {
      await deleteFromCloudinary(newlyUploadedPublicId).catch(() => {});
    }
    await GuestBlogEnquiry.findByIdAndUpdate(enquiryId, {
      $set: { status: previousStatus },
    }).catch(() => {});
    throw error;
  }
};

const rejectGuestBlogEnquiryService = async (
  enquiryId,
  rejectionReason = "",
  adminUser
) => {
  const enquiry = await GuestBlogEnquiry.findById(enquiryId);
  if (!enquiry) {
    throw createApiError(404, "Guest blog enquiry not found");
  }

  if (enquiry.status === "approved") {
    throw createApiError(400, "Cannot reject an already approved enquiry");
  }

  enquiry.status = "rejected";
  enquiry.rejectionReason = rejectionReason;
  enquiry.reviewedBy = adminUser._id;
  enquiry.reviewedAt = new Date();
  await enquiry.save();

  const populated = await GuestBlogEnquiry.findById(enquiry._id)
    .populate("categories.category", "name slug seoMeta")
    .populate("categories.subcategories", "name slug seoMeta");

  return formatCategoriesInDoc(populated);
};

module.exports = {
  submitGuestBlogService,
  listGuestBlogEnquiriesService,
  getGuestBlogEnquiryByIdService,
  approveGuestBlogEnquiryService,
  rejectGuestBlogEnquiryService,
};