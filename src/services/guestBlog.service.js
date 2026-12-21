const { GuestBlogEnquiry } = require("../models/GuestBlogEnquiry.model");
const { Blog } = require("../models/Blog.model");
const { User } = require("../models/User.model");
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

  const enquiry = await GuestBlogEnquiry.create({
    name: payload.name,
    email: payload.email,
    phone: payload.phone,
    title: payload.title || payload.metaTitle || "",
    categories: validatedCategories,
    shortDescription: payload.shortDescription,
    content: payload.content,
    featuredImage,
    contentImages,
    metaTitle: payload.metaTitle || "",
    focusKeyword: payload.focusKeyword || "",
    secondaryKeywords: payload.secondaryKeywords || [],
    suggestedSlug: payload.suggestedSlug || "",
    metaDescription: payload.metaDescription || "",
    faqs: payload.faqs || [],
    agreedToTerms: true,
    status: "pending",
  });

  const populated = await GuestBlogEnquiry.findById(enquiry._id).populate(
    "categories.category",
    "name slug seoMeta subCategories"
  );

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
    filter.$or = [
      { name: { $regex: query.search, $options: "i" } },
      { email: { $regex: query.search, $options: "i" } },
      { title: { $regex: query.search, $options: "i" } },
      { metaTitle: { $regex: query.search, $options: "i" } },
      { focusKeyword: { $regex: query.search, $options: "i" } },
      { secondaryKeywords: { $regex: query.search, $options: "i" } },
      { shortDescription: { $regex: query.search, $options: "i" } },
    ];
  }

  const [enquiries, total] = await Promise.all([
    GuestBlogEnquiry.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("categories.category", "name slug seoMeta subCategories")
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
    .populate("categories.category", "name slug seoMeta subCategories")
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
  const enquiry = await GuestBlogEnquiry.findById(enquiryId);
  if (!enquiry) {
    throw createApiError(404, "Guest blog enquiry not found");
  }

  if (enquiry.status === "approved") {
    throw createApiError(400, "This enquiry has already been approved");
  }

  const finalCategories = updates.categories
    ? await validateCategorySelections(updates.categories)
    : enquiry.categories;

  let featuredImage = { ...enquiry.featuredImage.toObject() };
  if (file) {
    const uploaded = await uploadBufferToCloudinary(
      file.buffer,
      "blogs/featured"
    );
    if (featuredImage.publicId) {
      await deleteFromCloudinary(featuredImage.publicId);
    }
    featuredImage = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      altText: updates.featuredImageAlt ?? featuredImage.altText,
      sizeOption: updates.featuredImageSize ?? featuredImage.sizeOption,
    };
  } else if (updates.featuredImageUrl) {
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
  const finalMetaTitle = updates.metaTitle ?? enquiry.metaTitle;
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

  let authorType = "guest";
  let author = null;
  const guestAuthor = {
    name: enquiry.name,
    email: enquiry.email,
    phone: enquiry.phone,
  };

  if (updates.authorType === "user" && updates.authorId) {
    const targetUser = await User.findOne({
      _id: updates.authorId,
      isDeleted: { $ne: true },
    });
    if (!targetUser) {
      throw createApiError(404, "Selected author user not found");
    }
    authorType = "user";
    author = targetUser._id;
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
    metaTitle: finalMetaTitle || finalTitle,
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

  const [populatedEnquiry, populatedBlog] = await Promise.all([
    GuestBlogEnquiry.findById(enquiry._id)
      .populate("categories.category", "name slug seoMeta subCategories")
      .populate("reviewedBy", "name email role")
      .populate("publishedBlogId", "slug status"),
    Blog.findById(blog._id)
      .populate("categories.category", "name slug seoMeta subCategories")
      .populate("author", "name email role avatar bio socialLinks"),
  ]);

  return {
    enquiry: formatCategoriesInDoc(populatedEnquiry),
    blog: formatCategoriesInDoc(populatedBlog),
  };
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

  const populated = await GuestBlogEnquiry.findById(enquiry._id).populate(
    "categories.category",
    "name slug seoMeta subCategories"
  );

  return formatCategoriesInDoc(populated);
};

module.exports = {
  submitGuestBlogService,
  listGuestBlogEnquiriesService,
  getGuestBlogEnquiryByIdService,
  approveGuestBlogEnquiryService,
  rejectGuestBlogEnquiryService,
};