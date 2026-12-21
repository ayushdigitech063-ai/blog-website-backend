const { Category } = require("../models/Category.model");
const { createApiError } = require("../utils/ApiError");
const { createSlug } = require("../utils/slugify");

const MAX_NAVBAR_CATEGORIES = 7;

const normalizeSubCategories = (subCategories = []) => {
  return subCategories.map((sub) => {
    const obj = typeof sub === "string" ? { name: sub } : sub;
    const normalized = {
      name: obj.name.trim(),
      slug: createSlug(obj.name),
      description: obj.description || "",
      seoMeta: {
        metaTitle: obj.seoMeta?.metaTitle?.trim() || "",
        metaDescription: obj.seoMeta?.metaDescription?.trim() || "",
      },
      isActive: obj.isActive !== undefined ? obj.isActive : true,
    };

    // Preserve _id on update so existing Blog references don't break
    if (obj._id) {
      normalized._id = obj._id;
    }

    return normalized;
  });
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
    subCategories: normalizeSubCategories(subCategories),
    showInNavbar,
    navbarOrder: assignedOrder,
    seoMeta: {
      metaTitle: seoMeta?.metaTitle?.trim() || "",
      metaDescription: seoMeta?.metaDescription?.trim() || "",
    },
    createdBy: superAdminId,
  });

  if (showInNavbar) {
    await normalizeNavbarOrders();
  }

  return Category.findById(category._id).lean();
};

const updateCategoryService = async (categoryId, updateData, superAdminId) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    throw createApiError(404, "Category not found");
  }

  const wasInNavbar = category.showInNavbar;
  const oldOrder = category.navbarOrder;
  const willBeInNavbar =
    updateData.showInNavbar !== undefined
      ? updateData.showInNavbar
      : wasInNavbar;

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
  if (updateData.subCategories !== undefined) {
    category.subCategories = normalizeSubCategories(updateData.subCategories);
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

  return Category.findById(category._id).lean();
};

const toggleCategoryStatusService = async (categoryId, isActive, superAdminId) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    throw createApiError(404, "Category not found");
  }

  category.isActive = isActive;
  category.updatedBy = superAdminId;
  await category.save();

  return Category.findById(category._id).lean();
};

const toggleSubCategoryStatusService = async (
  categoryId,
  subId,
  isActive,
  superAdminId
) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    throw createApiError(404, "Category not found");
  }

  const subCategory = category.subCategories.id(subId);
  if (!subCategory) {
    throw createApiError(404, "Subcategory not found");
  }

  subCategory.isActive = isActive;
  category.updatedBy = superAdminId;
  await category.save();

  return Category.findById(category._id).lean();
};

const reorderNavbarCategoriesService = async (items, superAdminId) => {
  const ids = items.map((item) => item.id);
  const existingCategories = await Category.find({ _id: { $in: ids } });

  if (existingCategories.length !== items.length) {
    throw createApiError(400, "One or more category IDs are invalid");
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
    .select("name slug navbarOrder seoMeta subCategories")
    .sort({ navbarOrder: 1 })
    .limit(MAX_NAVBAR_CATEGORIES)
    .lean();

  return categories.map((cat) => ({
    ...cat,
    subCategories: (cat.subCategories || [])
      .filter((sub) => sub.isActive)
      .map(({ _id, name, slug, seoMeta }) => ({ _id, name, slug, seoMeta })),
  }));
};

const getAllCategoriesTreeService = async ({ includeInactive = false } = {}) => {
  const filter = includeInactive ? {} : { isActive: true };
  const categories = await Category.find(filter)
    .sort({ showInNavbar: -1, navbarOrder: 1, createdAt: 1 })
    .lean();

  if (includeInactive) return categories;

  return categories.map((cat) => ({
    ...cat,
    subCategories: (cat.subCategories || []).filter((sub) => sub.isActive),
  }));
};

const deleteCategoryService = async (categoryId) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    throw createApiError(404, "Category not found");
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
  toggleSubCategoryStatusService,
  reorderNavbarCategoriesService,
  getNavbarCategoriesService,
  getAllCategoriesTreeService,
  deleteCategoryService,
};