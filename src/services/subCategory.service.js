const { SubCategory } = require("../models/SubCategory.model");
const { Category } = require("../models/Category.model");
const { Blog } = require("../models/Blog.model");
const { GuestBlogEnquiry } = require("../models/GuestBlogEnquiry.model");
const { createApiError } = require("../utils/ApiError");
const { createSlug } = require("../utils/slugify");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const createSubCategoryService = async (payload, superAdminId) => {
  const { category, name, description = "", seoMeta, isActive = true } = payload;

  const slug = createSlug(name);
  if (!slug) {
    throw createApiError(
      400,
      "Subcategory name must contain valid letters or numbers"
    );
  }

  const parentCategory = await Category.findById(category).select("_id").lean();
  if (!parentCategory) {
    throw createApiError(404, "Parent category not found");
  }

  const existing = await SubCategory.findOne({ category, slug })
    .select("_id")
    .lean();
  if (existing) {
    throw createApiError(
      409,
      "A subcategory with this name already exists under the selected category"
    );
  }

  const subCategory = await SubCategory.create({
    category,
    name: name.trim(),
    slug,
    description,
    seoMeta: {
      metaTitle: seoMeta?.metaTitle?.trim() || "",
      metaDescription: seoMeta?.metaDescription?.trim() || "",
    },
    isActive,
    createdBy: superAdminId,
  });

  return SubCategory.findById(subCategory._id)
    .populate("category", "name slug isActive")
    .lean();
};

const listSubCategoriesService = async (
  query = {},
  { includeInactive = false } = {}
) => {
  const filter = {};
  if (!includeInactive) filter.isActive = true;

  if (query.category) {
    if (objectIdRegex.test(query.category)) {
      filter.category = query.category;
    } else {
      const parent = await Category.findOne({
        slug: query.category.toLowerCase().trim(),
      })
        .select("_id")
        .lean();
      if (!parent) return [];
      filter.category = parent._id;
    }
  }

  if (query.isActive !== undefined && includeInactive) {
    filter.isActive = query.isActive === "true" || query.isActive === true;
  }

  return SubCategory.find(filter)
    .sort({ createdAt: 1 })
    .populate("category", "name slug isActive")
    .lean();
};

const updateSubCategoryService = async (subId, updateData, superAdminId) => {
  const subCategory = await SubCategory.findById(subId);
  if (!subCategory) {
    throw createApiError(404, "Subcategory not found");
  }

  const targetCategory = updateData.category || subCategory.category;
  if (
    updateData.category &&
    String(updateData.category) !== String(subCategory.category)
  ) {
    const parentExists = await Category.exists({ _id: updateData.category });
    if (!parentExists) {
      throw createApiError(404, "Parent category not found");
    }

    const [linkedBlog, linkedEnquiry] = await Promise.all([
      Blog.exists({
        "categories.subcategories": subId,
        isDeleted: { $ne: true },
      }),
      GuestBlogEnquiry.exists({ "categories.subcategories": subId }),
    ]);

    if (linkedBlog || linkedEnquiry) {
      throw createApiError(
        409,
        "Cannot move subcategory to another parent category while blogs or guest enquiries are linked to it"
      );
    }
  }

  if (updateData.name !== undefined || updateData.category !== undefined) {
    const nextName = updateData.name ?? subCategory.name;
    const nextSlug = createSlug(nextName);
    if (!nextSlug) {
      throw createApiError(
        400,
        "Subcategory name must contain valid letters or numbers"
      );
    }

    const duplicate = await SubCategory.findOne({
      _id: { $ne: subId },
      category: targetCategory,
      slug: nextSlug,
    })
      .select("_id")
      .lean();

    if (duplicate) {
      throw createApiError(
        409,
        "A subcategory with this name already exists under the selected category"
      );
    }

    subCategory.name = nextName.trim();
    subCategory.slug = nextSlug;
    subCategory.category = targetCategory;
  }

  if (updateData.description !== undefined) {
    subCategory.description = updateData.description;
  }
  if (updateData.isActive !== undefined) {
    subCategory.isActive = updateData.isActive;
  }
  if (updateData.seoMeta !== undefined) {
    if (updateData.seoMeta.metaTitle !== undefined) {
      subCategory.seoMeta.metaTitle = updateData.seoMeta.metaTitle;
    }
    if (updateData.seoMeta.metaDescription !== undefined) {
      subCategory.seoMeta.metaDescription = updateData.seoMeta.metaDescription;
    }
  }

  subCategory.updatedBy = superAdminId;
  await subCategory.save();

  return SubCategory.findById(subCategory._id)
    .populate("category", "name slug isActive")
    .lean();
};

const toggleSubCategoryStatusService = async (
  subId,
  isActive,
  superAdminId
) => {
  const subCategory = await SubCategory.findById(subId);
  if (!subCategory) {
    throw createApiError(404, "Subcategory not found");
  }

  subCategory.isActive = isActive;
  subCategory.updatedBy = superAdminId;
  await subCategory.save();

  return SubCategory.findById(subCategory._id)
    .populate("category", "name slug isActive")
    .lean();
};

const deleteSubCategoryService = async (subId) => {
  const subCategory = await SubCategory.findById(subId);
  if (!subCategory) {
    throw createApiError(404, "Subcategory not found");
  }

  const [hasBlogs, hasGuestEnquiries] = await Promise.all([
    Blog.exists({
      "categories.subcategories": subId,
      isDeleted: { $ne: true },
    }),
    GuestBlogEnquiry.exists({ "categories.subcategories": subId }),
  ]);

  if (hasBlogs || hasGuestEnquiries) {
    throw createApiError(
      409,
      "Cannot delete subcategory because blogs or guest enquiries are linked to it. Deactivate it instead."
    );
  }

  await subCategory.deleteOne();
  return true;
};

module.exports = {
  createSubCategoryService,
  listSubCategoriesService,
  updateSubCategoryService,
  toggleSubCategoryStatusService,
  deleteSubCategoryService,
};