const { Category } = require("../models/Category.model");
const { createApiError } = require("./ApiError");

// Validate ki frontend/postman se aayi category & subCategories IDs exist karti hain
const validateCategorySelections = async (categories = []) => {
  if (!Array.isArray(categories) || categories.length === 0) {
    throw createApiError(400, "At least one category is required");
  }

  const categoryIds = categories.map((item) => item.category);
  const dbCategories = await Category.find({
    _id: { $in: categoryIds },
    isActive: true,
  }).lean();

  const categoryMap = new Map(
    dbCategories.map((cat) => [cat._id.toString(), cat])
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
      const exists = (catDoc.subCategories || []).find(
        (sub) => sub._id.toString() === String(subId) && sub.isActive
      );
      if (!exists) {
        throw createApiError(
          400,
          `Invalid or inactive subcategory ID (${subId}) under category "${catDoc.name}"`
        );
      }
      validSubIds.push(exists._id);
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

    const selectedSubIds = new Set(
      (item.subcategories || []).map((id) => String(id))
    );

    const resolvedSubs = (cat.subCategories || [])
      .filter((sub) => selectedSubIds.has(String(sub._id)))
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