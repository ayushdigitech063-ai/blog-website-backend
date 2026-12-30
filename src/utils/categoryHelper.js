const { Category } = require("../models/Category.model");
const { SubCategory } = require("../models/SubCategory.model");
const { createApiError } = require("./ApiError");

// Validate ki frontend/postman se aayi category & subcategories IDs exist karti hain
const validateCategorySelections = async (categories = []) => {
  if (!Array.isArray(categories) || categories.length === 0) {
    throw createApiError(400, "At least one category is required");
  }

  const categoryIds = categories.map((item) => item.category);
  const allSubIds = categories.flatMap((item) => item.subcategories || []);

  const [dbCategories, dbSubCategories] = await Promise.all([
    Category.find({
      _id: { $in: categoryIds },
      isActive: true,
    })
      .select("_id name")
      .lean(),
    allSubIds.length > 0
      ? SubCategory.find({
          _id: { $in: allSubIds },
          isActive: true,
        })
          .select("_id category name")
          .lean()
      : [],
  ]);

  const categoryMap = new Map(
    dbCategories.map((cat) => [cat._id.toString(), cat])
  );
  const subCategoryMap = new Map(
    dbSubCategories.map((sub) => [sub._id.toString(), sub])
  );

  const normalized = [];

  for (const item of categories) {
    const catDoc = categoryMap.get(String(item.category));
    if (!catDoc) {
      throw createApiError(
        400,
        `Invalid or inactive category ID: ${item.category}`
      );
    }

    const subIds = item.subcategories || [];
    const validSubIds = [];

    for (const subId of subIds) {
      const subDoc = subCategoryMap.get(String(subId));
      if (!subDoc || String(subDoc.category) !== String(catDoc._id)) {
        throw createApiError(
          400,
          `Invalid or inactive subcategory ID (${subId}) under category "${catDoc.name}"`
        );
      }
      validSubIds.push(subDoc._id);
    }

    normalized.push({
      category: catDoc._id,
      subcategories: validSubIds,
    });
  }

  return normalized;
};

// Populated blog/enquiry doc ko clean { _id, name, slug } response mein format karta hai
const formatCategoriesInDoc = (doc) => {
  if (!doc) return doc;
  const obj = typeof doc.toObject === "function" ? doc.toObject() : doc;

  if (!Array.isArray(obj.categories)) return obj;

  obj.categories = obj.categories.map((item) => {
    const cat = item.category;
    if (!cat || typeof cat !== "object" || !cat.name) {
      return item;
    }

    const resolvedSubs = (item.subcategories || [])
      .filter((sub) => sub && typeof sub === "object" && sub.name)
      .map((sub) => ({
        _id: sub._id,
        name: sub.name,
        slug: sub.slug,
      }));

    return {
      category: {
        _id: cat._id,
        name: cat.name,
        slug: cat.slug,
      },
      subcategories: resolvedSubs,
    };
  });

  return obj;
};

module.exports = {
  validateCategorySelections,
  formatCategoriesInDoc,
};