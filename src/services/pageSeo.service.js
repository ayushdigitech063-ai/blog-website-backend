const { PageSeo } = require("../models/PageSeo.model");

const getPublicPageSeoService = async (slug) => {
  return PageSeo.findOne({ slug: slug.toLowerCase().trim() })
    .select("slug seoMeta")
    .lean();
};

const listAllPageSeoService = async () => {
  return PageSeo.find().sort({ pageName: 1 }).lean();
};

const upsertPageSeoService = async (slug, payload, adminUser) => {
  const cleanSlug = slug.toLowerCase().trim();

  return PageSeo.findOneAndUpdate(
    { slug: cleanSlug },
    {
      $set: {
        pageName: payload.pageName,
        seoMeta: payload.seoMeta,
        updatedBy: adminUser._id,
      },
    },
    { new: true, upsert: true, runValidators: true }
  ).lean();
};

const deletePageSeoService = async (slug) => {
  const cleanSlug = slug.toLowerCase().trim();
  return PageSeo.findOneAndDelete({ slug: cleanSlug }).lean();
};

module.exports = {
  getPublicPageSeoService,
  listAllPageSeoService,
  upsertPageSeoService,
  deletePageSeoService,
};