const { Category } = require("../models/Category.model");
const { SubCategory } = require("../models/SubCategory.model");
const { Blog } = require("../models/Blog.model");
const { GuestBlogEnquiry } = require("../models/GuestBlogEnquiry.model");
const { SiteInfo } = require("../models/SiteInfo.model");
const { createApiError } = require("../utils/ApiError");
const { createSlug } = require("../utils/slugify");

const getCategoryLimits = async () => {
  const info = await SiteInfo.findOne({ key: "default" })
    .select("navbarCategoryLimit footerCategoryLimit -_id")
    .lean();

  return {
    navbarLimit: info?.navbarCategoryLimit ?? 5,
    footerLimit: info?.footerCategoryLimit ?? 5,
  };
};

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

const normalizeFooterOrders = async () => {
  const footerCats = await Category.find({ showInFooter: true }).sort({
    footerOrder: 1,
    updatedAt: 1,
  });

  for (let i = 0; i < footerCats.length; i++) {
    const expectedOrder = i + 1;
    if (footerCats[i].footerOrder !== expectedOrder) {
      footerCats[i].footerOrder = expectedOrder;
      await footerCats[i].save();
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
    showInFooter = false,
    footerOrder,
    seoMeta,
  } = payload;

  if (!createSlug(name)) {
    throw createApiError(
      400,
      "Category name must contain valid letters or numbers"
    );
  }

  const { navbarLimit, footerLimit } = await getCategoryLimits();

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

  let assignedNavbarOrder = null;

  if (showInNavbar) {
    const currentNavbarCount = await Category.countDocuments({
      showInNavbar: true,
    });

    if (currentNavbarCount >= navbarLimit) {
      throw createApiError(
        400,
        `Category navbar limit is already complete (${currentNavbarCount}/${navbarLimit}). Disable 'showInNavbar' on an existing category or increase the limit in Site Info.`
      );
    }

    const targetOrder = navbarOrder
      ? Math.min(navbarOrder, currentNavbarCount + 1)
      : currentNavbarCount + 1;

    await Category.updateMany(
      { showInNavbar: true, navbarOrder: { $gte: targetOrder } },
      { $inc: { navbarOrder: 1 } }
    );

    assignedNavbarOrder = targetOrder;
  }

  let assignedFooterOrder = null;

  if (showInFooter) {
    const currentFooterCount = await Category.countDocuments({
      showInFooter: true,
    });

    if (currentFooterCount >= footerLimit) {
      throw createApiError(
        400,
        `Category footer limit is already complete (${currentFooterCount}/${footerLimit}). Disable 'showInFooter' on an existing category or increase the limit in Site Info.`
      );
    }

    const targetOrder = footerOrder
      ? Math.min(footerOrder, currentFooterCount + 1)
      : currentFooterCount + 1;

    await Category.updateMany(
      { showInFooter: true, footerOrder: { $gte: targetOrder } },
      { $inc: { footerOrder: 1 } }
    );

    assignedFooterOrder = targetOrder;
  }

  const category = await Category.create({
    name,
    description,
    showInNavbar,
    navbarOrder: assignedNavbarOrder,
    showInFooter,
    footerOrder: assignedFooterOrder,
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
      if (showInNavbar) await normalizeNavbarOrders();
      if (showInFooter) await normalizeFooterOrders();
      throw error;
    }
  }

  if (showInNavbar) await normalizeNavbarOrders();
  if (showInFooter) await normalizeFooterOrders();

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

  let nextSlug;
  if (updateData.slug !== undefined) {
    nextSlug = createSlug(updateData.slug);
    if (!nextSlug) {
      throw createApiError(
        400,
        "Slug must contain valid letters or numbers"
      );
    }
  } else if (updateData.name !== undefined && updateData.name !== category.name) {
    nextSlug = createSlug(updateData.name);
  }

  if (nextSlug && nextSlug !== category.slug) {
    const existingSlug = await Category.findOne({
      _id: { $ne: category._id },
      slug: nextSlug,
    })
      .select("_id")
      .lean();

    if (existingSlug) {
      throw createApiError(
        409,
        `A category with slug "${nextSlug}" already exists`
      );
    }

    category.slug = nextSlug;
  }

  const { navbarLimit, footerLimit } = await getCategoryLimits();

  const wasInNavbar = category.showInNavbar;
  const oldNavbarOrder = category.navbarOrder;
  const wasInFooter = category.showInFooter;
  const oldFooterOrder = category.footerOrder;

  const willBeActive =
    updateData.isActive !== undefined ? updateData.isActive : category.isActive;
  const willBeInNavbar = willBeActive
    ? updateData.showInNavbar !== undefined
      ? updateData.showInNavbar
      : wasInNavbar
    : false;
  const willBeInFooter = willBeActive
    ? updateData.showInFooter !== undefined
      ? updateData.showInFooter
      : wasInFooter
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

    if (currentNavbarCount >= navbarLimit) {
      throw createApiError(
        400,
        `Category navbar limit is already complete (${currentNavbarCount}/${navbarLimit}). Disable 'showInNavbar' on an existing category or increase the limit in Site Info.`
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
    updateData.navbarOrder !== oldNavbarOrder
  ) {
    const newOrder = updateData.navbarOrder;
    const occupantCategory = await Category.findOne({
      _id: { $ne: category._id },
      showInNavbar: true,
      navbarOrder: newOrder,
    });

    if (occupantCategory && oldNavbarOrder) {
      occupantCategory.navbarOrder = oldNavbarOrder;
      await occupantCategory.save();
    }

    category.navbarOrder = newOrder;
    await category.save();
    await normalizeNavbarOrders();
  }

  if (wasInFooter && !willBeInFooter) {
    category.showInFooter = false;
    category.footerOrder = null;
    await category.save();
    await normalizeFooterOrders();
  } else if (!wasInFooter && willBeInFooter) {
    const currentFooterCount = await Category.countDocuments({
      showInFooter: true,
    });

    if (currentFooterCount >= footerLimit) {
      throw createApiError(
        400,
        `Category footer limit is already complete (${currentFooterCount}/${footerLimit}). Disable 'showInFooter' on an existing category or increase the limit in Site Info.`
      );
    }

    const targetOrder = updateData.footerOrder
      ? Math.min(updateData.footerOrder, currentFooterCount + 1)
      : currentFooterCount + 1;

    await Category.updateMany(
      { showInFooter: true, footerOrder: { $gte: targetOrder } },
      { $inc: { footerOrder: 1 } }
    );

    category.showInFooter = true;
    category.footerOrder = targetOrder;
    await category.save();
    await normalizeFooterOrders();
  } else if (
    wasInFooter &&
    willBeInFooter &&
    updateData.footerOrder !== undefined &&
    updateData.footerOrder !== oldFooterOrder
  ) {
    const newOrder = updateData.footerOrder;
    const occupantCategory = await Category.findOne({
      _id: { $ne: category._id },
      showInFooter: true,
      footerOrder: newOrder,
    });

    if (occupantCategory && oldFooterOrder) {
      occupantCategory.footerOrder = oldFooterOrder;
      await occupantCategory.save();
    }

    category.footerOrder = newOrder;
    await category.save();
    await normalizeFooterOrders();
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
  const wasInFooter = category.showInFooter;

  category.isActive = isActive;
  if (!isActive) {
    category.showInNavbar = false;
    category.navbarOrder = null;
    category.showInFooter = false;
    category.footerOrder = null;
  }
  category.updatedBy = superAdminId;
  await category.save();

  if (!isActive && wasInNavbar) await normalizeNavbarOrders();
  if (!isActive && wasInFooter) await normalizeFooterOrders();

  const updated = await Category.findById(category._id).lean();
  const [withSubs] = await attachSubCategories([updated]);
  return withSubs;
};

const reorderNavbarCategoriesService = async (items, superAdminId) => {
  const { navbarLimit } = await getCategoryLimits();
  if (items.length > navbarLimit) {
    throw createApiError(
      400,
      `Category navbar limit is already complete. Maximum ${navbarLimit} categories are allowed in the navbar.`
    );
  }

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

const reorderFooterCategoriesService = async (items, superAdminId) => {
  const { footerLimit } = await getCategoryLimits();
  if (items.length > footerLimit) {
    throw createApiError(
      400,
      `Category footer limit is already complete. Maximum ${footerLimit} categories are allowed in the footer.`
    );
  }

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
          showInFooter: true,
          footerOrder: item.footerOrder,
          updatedBy: superAdminId,
        },
      },
    },
  }));

  await Category.bulkWrite(bulkOps);
  await normalizeFooterOrders();

  return getFooterCategoriesService();
};

const getNavbarCategoriesService = async () => {
  const { navbarLimit } = await getCategoryLimits();
  if (navbarLimit === 0) return [];

  const categories = await Category.find({
    showInNavbar: true,
    isActive: true,
  })
    .select("name slug navbarOrder seoMeta")
    .sort({ navbarOrder: 1, name: 1 })
    .limit(navbarLimit)
    .lean();

  return attachSubCategories(categories, {
    onlyActive: true,
    leanNavbarShape: true,
  });
};

const getFooterCategoriesService = async () => {
  const { footerLimit } = await getCategoryLimits();
  if (footerLimit === 0) return [];

  const categories = await Category.find({
    showInFooter: true,
    isActive: true,
  })
    .select("name slug footerOrder -_id")
    .sort({ footerOrder: 1, name: 1 })
    .limit(footerLimit)
    .lean();

  return categories.map((cat) => ({
    label: cat.name,
    url: `/category/${cat.slug}`,
    order: cat.footerOrder,
  }));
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
  const wasInFooter = category.showInFooter;
  await category.deleteOne();

  if (wasInNavbar) await normalizeNavbarOrders();
  if (wasInFooter) await normalizeFooterOrders();

  return true;
};

module.exports = {
  createCategoryService,
  updateCategoryService,
  toggleCategoryStatusService,
  reorderNavbarCategoriesService,
  reorderFooterCategoriesService,
  getNavbarCategoriesService,
  getFooterCategoriesService,
  getAllCategoriesTreeService,
  deleteCategoryService,
};