const { Category } = require("../models/Category.model");
const { SubCategory } = require("../models/SubCategory.model");
const { Blog } = require("../models/Blog.model");
const { GuestBlogEnquiry } = require("../models/GuestBlogEnquiry.model");
const { createApiError } = require("../utils/ApiError");
const { createSlug } = require("../utils/slugify");

const MAX_NAVBAR_CATEGORIES = 7;

const attachSubCategories = async (
  categories,
  { onlyActive = false, leanNavbarShape = false } = {}
) => {
  if (!categories.length) return [];

  const categoryIds = categories.map((cat) => cat._id);
  const subFilter = { category: { $in: categoryIds } };
  if (onlyActive) subFilter.isActive = true;

  const subs = await SubCategory.find(subFilter).sort({ createdAt: 1 }).lean();

  const subsByCategory = new Map();
  for (const sub of subs) {
    const key = String(sub.category);
    if (!subsByCategory.has(key)) subsByCategory.set(key, []);
    subsByCategory.get(key).push(
      leanNavbarShape
        ? {
            _id: sub._id,
            name: sub.name,
            slug: sub.slug,
            seoMeta: sub.seoMeta,
          }
        : sub
    );
  }

  return categories.map((cat) => ({
    ...cat,
    subCategories: subsByCategory.get(String(cat._id)) || [],
  }));
};

const syncSubCategoriesOnUpdate = async (
  categoryId,
  subCategories = [],
  superAdminId
) => {
  const seenSlugs = new Set();

  for (const item of subCategories) {
    const obj = typeof item === "string" ? { name: item } : item;
    const subSlug = createSlug(obj.name);

    if (!subSlug) {
      throw createApiError(
        400,
        `Subcategory "${obj.name}" must contain valid letters or numbers`
      );
    }

    if (seenSlugs.has(subSlug)) {
      throw createApiError(
        409,
        `Duplicate subcategory "${obj.name}" in the request`
      );
    }
    seenSlugs.add(subSlug);

    if (obj._id) {
      const existing = await SubCategory.findOne({
        _id: obj._id,
        category: categoryId,
      });

      if (!existing) {
        throw createApiError(
          404,
          `Subcategory with ID ${obj._id} not found under this category`
        );
      }

      const duplicateSlug = await SubCategory.findOne({
        _id: { $ne: obj._id },
        category: categoryId,
        slug: subSlug,
      })
        .select("_id")
        .lean();

      if (duplicateSlug) {
        throw createApiError(
          409,
          `Subcategory "${obj.name}" already exists under this category`
        );
      }

      existing.name = obj.name.trim();
      existing.slug = subSlug;
      if (obj.description !== undefined) existing.description = obj.description;
      if (obj.isActive !== undefined) existing.isActive = obj.isActive;
      if (obj.seoMeta !== undefined) {
        if (obj.seoMeta.metaTitle !== undefined) {
          existing.seoMeta.metaTitle = obj.seoMeta.metaTitle.trim();
        }
        if (obj.seoMeta.metaDescription !== undefined) {
          existing.seoMeta.metaDescription = obj.seoMeta.metaDescription.trim();
        }
      }
      existing.updatedBy = superAdminId;
      await existing.save();
    } else {
      const duplicateSlug = await SubCategory.findOne({
        category: categoryId,
        slug: subSlug,
      })
        .select("_id")
        .lean();

      if (duplicateSlug) {
        throw createApiError(
          409,
          `Subcategory "${obj.name}" already exists under this category`
        );
      }

      await SubCategory.create({
        category: categoryId,
        name: obj.name.trim(),
        slug: subSlug,
        description: obj.description || "",
        seoMeta: {
          metaTitle: obj.seoMeta?.metaTitle?.trim() || "",
          metaDescription: obj.seoMeta?.metaDescription?.trim() || "",
        },
        isActive: obj.isActive !== undefined ? obj.isActive : true,
        createdBy: superAdminId,
      });
    }
  }
};

const normalizeNavbarOrders = async () => {
  const navbarCats = await Category.find({ showInNavbar: true }).sort({
    navbarOrder: 1,
    updatedAt: 1,
  });

  for (let i = 0; i < navbarCats.length; i++) {
    const expectedOrder = i + 1;
    if (navbarCats[i].navbarOrder !== expectedOrder) {
      navbarCats[i].navbarOrder = expectedOrder;
      await navbarCats[i].save();
    }
  }
};

const createCategoryService = async (payload, superAdminId) => {
  const {
    name,
    description = "",
    subCategories = [],
    showInNavbar = false,
    navbarOrder,
    seoMeta,
  } = payload;

  if (!createSlug(name)) {
    throw createApiError(
      400,
      "Category name must contain valid letters or numbers"
    );
  }

  const preparedSubs = [];
  const seenSlugs = new Set();

  for (const item of subCategories) {
    const obj = typeof item === "string" ? { name: item } : item;
    const subSlug = createSlug(obj.name);

    if (!subSlug) {
      throw createApiError(
        400,
        `Subcategory "${obj.name}" must contain valid letters or numbers`
      );
    }

    if (seenSlugs.has(subSlug)) {
      throw createApiError(
        409,
        `Duplicate subcategory "${obj.name}" in the request`
      );
    }
    seenSlugs.add(subSlug);

    preparedSubs.push({
      name: obj.name.trim(),
      slug: subSlug,
      description: obj.description || "",
      seoMeta: {
        metaTitle: obj.seoMeta?.metaTitle?.trim() || "",
        metaDescription: obj.seoMeta?.metaDescription?.trim() || "",
      },
      isActive: obj.isActive !== undefined ? obj.isActive : true,
    });
  }

  let assignedOrder = null;

  if (showInNavbar) {
    const currentNavbarCount = await Category.countDocuments({
      showInNavbar: true,
    });

    if (currentNavbarCount >= MAX_NAVBAR_CATEGORIES) {
      throw createApiError(
        400,
        `Maximum ${MAX_NAVBAR_CATEGORIES} categories are allowed in the navbar. Disable 'showInNavbar' on an existing category first.`
      );
    }

    const targetOrder = navbarOrder
      ? Math.min(navbarOrder, currentNavbarCount + 1)
      : currentNavbarCount + 1;

    await Category.updateMany(
      { showInNavbar: true, navbarOrder: { $gte: targetOrder } },
      { $inc: { navbarOrder: 1 } }
    );

    assignedOrder = targetOrder;
  }

  const category = await Category.create({
    name,
    description,
    showInNavbar,
    navbarOrder: assignedOrder,
    seoMeta: {
      metaTitle: seoMeta?.metaTitle?.trim() || "",
      metaDescription: seoMeta?.metaDescription?.trim() || "",
    },
    createdBy: superAdminId,
  });

  if (preparedSubs.length > 0) {
    const subDocs = preparedSubs.map((sub) => ({
      ...sub,
      category: category._id,
      createdBy: superAdminId,
    }));

    try {
      await SubCategory.insertMany(subDocs, { ordered: true });
    } catch (error) {
      await category.deleteOne();
      if (showInNavbar) {
        await normalizeNavbarOrders();
      }
      throw error;
    }
  }

  if (showInNavbar) {
    await normalizeNavbarOrders();
  }

  const doc = await Category.findById(category._id).lean();
  const [withSubs] = await attachSubCategories([doc]);
  return withSubs;
};

const updateCategoryService = async (categoryId, updateData, superAdminId) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    throw createApiError(404, "Category not found");
  }

  if (updateData.name !== undefined && !createSlug(updateData.name)) {
    throw createApiError(
      400,
      "Category name must contain valid letters or numbers"
    );
  }

  const wasInNavbar = category.showInNavbar;
  const oldOrder = category.navbarOrder;
  const willBeActive =
    updateData.isActive !== undefined ? updateData.isActive : category.isActive;
  const willBeInNavbar = willBeActive
    ? updateData.showInNavbar !== undefined
      ? updateData.showInNavbar
      : wasInNavbar
    : false;

  if (wasInNavbar && !willBeInNavbar) {
    category.showInNavbar = false;
    category.navbarOrder = null;
    await category.save();
    await normalizeNavbarOrders();
  } else if (!wasInNavbar && willBeInNavbar) {
    const currentNavbarCount = await Category.countDocuments({
      showInNavbar: true,
    });

    if (currentNavbarCount >= MAX_NAVBAR_CATEGORIES) {
      throw createApiError(
        400,
        `Navbar already has ${MAX_NAVBAR_CATEGORIES} categories. Set 'showInNavbar: false' on one category first.`
      );
    }

    const targetOrder = updateData.navbarOrder
      ? Math.min(updateData.navbarOrder, currentNavbarCount + 1)
      : currentNavbarCount + 1;

    await Category.updateMany(
      { showInNavbar: true, navbarOrder: { $gte: targetOrder } },
      { $inc: { navbarOrder: 1 } }
    );

    category.showInNavbar = true;
    category.navbarOrder = targetOrder;
    await category.save();
    await normalizeNavbarOrders();
  } else if (
    wasInNavbar &&
    willBeInNavbar &&
    updateData.navbarOrder !== undefined &&
    updateData.navbarOrder !== oldOrder
  ) {
    const newOrder = updateData.navbarOrder;
    const occupantCategory = await Category.findOne({
      _id: { $ne: category._id },
      showInNavbar: true,
      navbarOrder: newOrder,
    });

    if (occupantCategory && oldOrder) {
      occupantCategory.navbarOrder = oldOrder;
      await occupantCategory.save();
    }

    category.navbarOrder = newOrder;
    await category.save();
    await normalizeNavbarOrders();
  }

  if (updateData.name !== undefined) category.name = updateData.name;
  if (updateData.description !== undefined) {
    category.description = updateData.description;
  }
  if (updateData.isActive !== undefined) {
    category.isActive = updateData.isActive;
  }
  if (updateData.seoMeta !== undefined) {
    if (updateData.seoMeta.metaTitle !== undefined) {
      category.seoMeta.metaTitle = updateData.seoMeta.metaTitle;
    }
    if (updateData.seoMeta.metaDescription !== undefined) {
      category.seoMeta.metaDescription = updateData.seoMeta.metaDescription;
    }
  }

  category.updatedBy = superAdminId;
  await category.save();

  if (updateData.subCategories !== undefined) {
    await syncSubCategoriesOnUpdate(
      category._id,
      updateData.subCategories,
      superAdminId
    );
  }

  const updated = await Category.findById(category._id).lean();
  const [withSubs] = await attachSubCategories([updated]);
  return withSubs;
};

const toggleCategoryStatusService = async (
  categoryId,
  isActive,
  superAdminId
) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    throw createApiError(404, "Category not found");
  }

  const wasInNavbar = category.showInNavbar;
  category.isActive = isActive;
  if (!isActive) {
    category.showInNavbar = false;
    category.navbarOrder = null;
  }
  category.updatedBy = superAdminId;
  await category.save();

  if (!isActive && wasInNavbar) {
    await normalizeNavbarOrders();
  }

  const updated = await Category.findById(category._id).lean();
  const [withSubs] = await attachSubCategories([updated]);
  return withSubs;
};

const reorderNavbarCategoriesService = async (items, superAdminId) => {
  const ids = items.map((item) => item.id);
  const existingCategories = await Category.find({
    _id: { $in: ids },
    isActive: true,
  });

  if (existingCategories.length !== items.length) {
    throw createApiError(
      400,
      "One or more category IDs are invalid or inactive"
    );
  }

  const bulkOps = items.map((item) => ({
    updateOne: {
      filter: { _id: item.id },
      update: {
        $set: {
          showInNavbar: true,
          navbarOrder: item.navbarOrder,
          updatedBy: superAdminId,
        },
      },
    },
  }));

  await Category.bulkWrite(bulkOps);
  await normalizeNavbarOrders();

  return getNavbarCategoriesService();
};

const getNavbarCategoriesService = async () => {
  const categories = await Category.find({
    showInNavbar: true,
    isActive: true,
  })
    .select("name slug navbarOrder seoMeta")
    .sort({ navbarOrder: 1 })
    .limit(MAX_NAVBAR_CATEGORIES)
    .lean();

  return attachSubCategories(categories, {
    onlyActive: true,
    leanNavbarShape: true,
  });
};

const getAllCategoriesTreeService = async ({ includeInactive = false } = {}) => {
  const filter = includeInactive ? {} : { isActive: true };
  const categories = await Category.find(filter)
    .sort({ showInNavbar: -1, navbarOrder: 1, createdAt: 1 })
    .lean();

  return attachSubCategories(categories, { onlyActive: !includeInactive });
};

const deleteCategoryService = async (categoryId) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    throw createApiError(404, "Category not found");
  }

  const [hasSubCategories, hasBlogs, hasGuestEnquiries] = await Promise.all([
    SubCategory.exists({ category: categoryId }),
    Blog.exists({ "categories.category": categoryId, isDeleted: { $ne: true } }),
    GuestBlogEnquiry.exists({ "categories.category": categoryId }),
  ]);

  if (hasSubCategories) {
    throw createApiError(
      409,
      "Cannot delete category while subcategories exist under it. Delete or move them first."
    );
  }

  if (hasBlogs || hasGuestEnquiries) {
    throw createApiError(
      409,
      "Cannot delete category because blogs or guest enquiries are linked to it. Deactivate it instead."
    );
  }

  const wasInNavbar = category.showInNavbar;
  await category.deleteOne();

  if (wasInNavbar) {
    await normalizeNavbarOrders();
  }

  return true;
};

module.exports = {
  createCategoryService,
  updateCategoryService,
  toggleCategoryStatusService,
  reorderNavbarCategoriesService,
  getNavbarCategoriesService,
  getAllCategoriesTreeService,
  deleteCategoryService,
};