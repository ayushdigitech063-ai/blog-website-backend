const slugifyLib = require("slugify");

const createSlug = (text = "") => {
  return slugifyLib(text, {
    lower: true,
    strict: true,
    trim: true,
  });
};

const generateUniqueSlug = async (Model, rawText, excludeId = null) => {
  const baseSlug = createSlug(rawText) || `blog-${Date.now()}`;
  let slug = baseSlug;
  let counter = 1;

  while (true) {
    const query = { slug };
    if (excludeId) query._id = { $ne: excludeId };

    const exists = await Model.exists(query);
    if (!exists) return slug;

    slug = `${baseSlug}-${counter}`;
    counter += 1;
  }
};

module.exports = { createSlug, generateUniqueSlug };