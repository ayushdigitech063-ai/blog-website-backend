const { Category } = require("../models/Category.model");
const { createApiError } = require("../utils/ApiError");

const MAX_NAVBAR_CATEGORIES = 7;

// Helper: Normalize navbar orders cleanly to 1..N without gaps
const normalizeNavbarOrders = async () => {
  const navbarCats = await Category.find({
    parentCategory: null,
    showInNavbar: true,
  }).sort({ navbarOrder: 1, updatedAt: 1 });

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
    description,
    icon,
    parentCategory,
    subcategories = [],
    showInNavbar = false,
    navbarOrder,
    seoMeta,
  } = payload;

  const parentId = parentCategory || null;

  // Case A: Single subcategory under an existing Main Category
  if (parentId) {
    const parentDoc = await Category.findById(parentId);
    if (!parentDoc) {
      throw createApiError(404, "Parent category not found");
    }
    if (parentDoc.parentCategory !== null) {
      throw createApiError(400, "Cannot create a subcategory inside another subcategory");
    }

    return Category.create({
      name,
      description,
      icon,
      parentCategory: parentId,
      showInNavbar: false,
      navbarOrder: null,
      seoMeta,
      createdBy: superAdminId,
    });
  }

  // Case B: Main Category
  let assignedOrder = null;

  if (showInNavbar) {
    const currentNavbarCount = await Category.countDocuments({
      parentCategory: null,
      showInNavbar: true,
    });

    if (currentNavbarCount >= MAX_NAVBAR_CATEGORIES) {
      throw createApiError(
        400,
        `Maximum ${MAX_NAVBAR_CATEGORIES} categories are allowed in the navbar. Disable 'showInNavbar' on an existing category first.`
      );
    }

    // If order is provided (e.g. 3), shift existing >= 3 down by +1; otherwise append at end
    const targetOrder = navbarOrder
      ? Math.min(navbarOrder, currentNavbarCount + 1)
      : currentNavbarCount + 1;

    await Category.updateMany(
      {
        parentCategory: null,
        showInNavbar: true,
        navbarOrder: { $gte: targetOrder },
      },
      { $inc: { navbarOrder: 1 } }
    );

    assignedOrder = targetOrder;
  }

  const mainCategory = await Category.create({
    name,
    description,
    icon,
    parentCategory: null,
    showInNavbar,
    navbarOrder: assignedOrder,
    seoMeta,
    createdBy: superAdminId,
  });

  if (showInNavbar) {
    await normalizeNavbarOrders();
  }

  let createdSubcategories = [];
  if (subcategories.length > 0) {
    const subDocs = subcategories.map((sub) => {
      const subObj = typeof sub === "string" ? { name: sub } : sub;
      return {
        name: subObj.name,
        description: subObj.description || "",
        icon: subObj.icon || "",
        parentCategory: mainCategory._id,
        showInNavbar: false,
        navbarOrder: null,
        createdBy: superAdminId,
      };
    });
    createdSubcategories = await Category.create(subDocs);
  }

  const freshMain = await Category.findById(mainCategory._id).lean();
  return { ...freshMain, subcategories: createdSubcategories };
};

const updateCategoryService = async (categoryId, updateData, superAdminId) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    throw createApiError(404, "Category not found");
  }

  const wasInNavbar = category.showInNavbar;
  const oldOrder = category.navbarOrder;
  const willBeInNavbar =
    updateData.showInNavbar !== undefined ? updateData.showInNavbar : wasInNavbar;

  if (category.parentCategory !== null && willBeInNavbar) {
    throw createApiError(400, "Subcategories cannot be shown in the main navbar");
  }

  // Handle Navbar Visibility & Order Changes for Main Categories
  if (category.parentCategory === null) {
    // Scenario 1: Turning OFF showInNavbar (true -> false)
    if (wasInNavbar && !willBeInNavbar) {
      category.showInNavbar = false;
      category.navbarOrder = null;
      await category.save();
      await normalizeNavbarOrders(); // Shifts remaining categories up so no gap remains
    }

    // Scenario 2: Turning ON showInNavbar (false -> true)
    else if (!wasInNavbar && willBeInNavbar) {
      const currentNavbarCount = await Category.countDocuments({
        parentCategory: null,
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
        {
          parentCategory: null,
          showInNavbar: true,
          navbarOrder: { $gte: targetOrder },
        },
        { $inc: { navbarOrder: 1 } }
      );

      category.showInNavbar = true;
      category.navbarOrder = targetOrder;
      await category.save();
      await normalizeNavbarOrders();
    }

    // Scenario 3: Already in Navbar (true -> true) and changing navbarOrder (e.g. 4 -> 5 swaps 5 -> 4)
    else if (
      wasInNavbar &&
      willBeInNavbar &&
      updateData.navbarOrder !== undefined &&
      updateData.navbarOrder !== oldOrder
    ) {
      const newOrder = updateData.navbarOrder;

      const occupantCategory = await Category.findOne({
        _id: { $ne: category._id },
        parentCategory: null,
        showInNavbar: true,
        navbarOrder: newOrder,
      });

      if (occupantCategory && oldOrder) {
        // Direct swap: e.g., 4 becomes 5, and 5 becomes 4
        occupantCategory.navbarOrder = oldOrder;
        await occupantCategory.save();
      }

      category.navbarOrder = newOrder;
      await category.save();
      await normalizeNavbarOrders();
    }
  }

  // Update remaining standard fields
  if (updateData.name !== undefined) category.name = updateData.name;
  if (updateData.description !== undefined) category.description = updateData.description;
  if (updateData.icon !== undefined) category.icon = updateData.icon;
  if (updateData.isActive !== undefined) category.isActive = updateData.isActive;
  if (updateData.seoMeta !== undefined) {
    category.seoMeta = { ...category.seoMeta, ...updateData.seoMeta };
  }

  category.updatedBy = superAdminId;
  await category.save();

  return Category.findById(category._id).populate("subcategories").lean();
};

// Bulk Reorder Endpoint Service (e.g., drag-and-drop all 7 navbar items at once)
const reorderNavbarCategoriesService = async (items, superAdminId) => {
  const ids = items.map((item) => item.id);
  const existingCategories = await Category.find({
    _id: { $in: ids },
    parentCategory: null,
  });

  if (existingCategories.length !== items.length) {
    throw createApiError(400, "One or more category IDs are invalid or are subcategories");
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
  return Category.find({
    parentCategory: null,
    showInNavbar: true,
    isActive: true,
  })
    .select("name slug icon navbarOrder")
    .sort({ navbarOrder: 1 })
    .limit(MAX_NAVBAR_CATEGORIES)
    .populate({
      path: "subcategories",
      match: { isActive: true },
      select: "name slug icon",
      options: { sort: { name: 1 } },
    })
    .lean();
};

const getAllCategoriesTreeService = async ({ includeInactive = false }) => {
  const filter = { parentCategory: null };
  if (!includeInactive) filter.isActive = true;

  const subFilter = includeInactive ? {} : { isActive: true };

  return Category.find(filter)
    .sort({ showInNavbar: -1, navbarOrder: 1, createdAt: 1 })
    .populate({
      path: "subcategories",
      match: subFilter,
      options: { sort: { createdAt: 1 } },
    })
    .lean();
};

const deleteCategoryService = async (categoryId) => {
  const category = await Category.findById(categoryId);
  if (!category) {
    throw createApiError(404, "Category not found");
  }

  const subCount = await Category.countDocuments({ parentCategory: categoryId });
  if (subCount > 0) {
    throw createApiError(
      400,
      `Cannot delete category because it has ${subCount} subcategories. Delete them first.`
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
  reorderNavbarCategoriesService,
  getNavbarCategoriesService,
  getAllCategoriesTreeService,
  deleteCategoryService,
};