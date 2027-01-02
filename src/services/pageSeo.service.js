const { PageSeo } = require("../models/PageSeo.model");
const { createApiError } = require("../utils/ApiError");

const generateSlug = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
};

const getPublicPageSeoService = async (slug) => {
  return PageSeo.findOne({ slug: slug.toLowerCase().trim() })
    .select("slug seoMeta")
    .lean();
};

const getPublicFooterLinksService = async () => {
  const pages = await PageSeo.find({ showInFooter: true })
    .sort({ footerOrder: 1, pageName: 1 })
    .select("pageName slug footerOrder -_id")
    .lean();

  return pages.map((page) => ({
    label: page.pageName,
    url: page.slug === "home" ? "/" : `/${page.slug}`,
    order: page.footerOrder,
  }));
};

const listAllPageSeoService = async () => {
  return PageSeo.find().sort({ footerOrder: 1, pageName: 1 }).lean();
};

const upsertPageSeoService = async (slug, payload, adminUser) => {
  const currentSlug = slug.toLowerCase().trim();
  const existing = await PageSeo.findOne({ slug: currentSlug }).lean();

  if (!existing && !payload.pageName) {
    throw createApiError(400, "pageName is required when creating a new page");
  }

  const updateFields = {
    updatedBy: adminUser._id,
  };

  if (payload.pageName !== undefined) {
    updateFields.pageName = payload.pageName;

    const newSlug = generateSlug(payload.pageName);
    if (!newSlug) {
      throw createApiError(400, "Invalid pageName for slug generation");
    }

    if (newSlug !== currentSlug) {
      const conflict = await PageSeo.findOne({
        slug: newSlug,
        ...(existing ? { _id: { $ne: existing._id } } : {}),
      }).lean();

      if (conflict) {
        throw createApiError(409, `Slug '${newSlug}' already exists`);
      }

      updateFields.slug = newSlug;
    }
  }

  if (payload.showInFooter !== undefined) {
    updateFields.showInFooter = payload.showInFooter;
  }

  if (payload.footerOrder !== undefined) {
    updateFields.footerOrder = payload.footerOrder;
  }

  if (payload.seoMeta) {
    if (payload.seoMeta.metaTitle !== undefined) {
      updateFields["seoMeta.metaTitle"] = payload.seoMeta.metaTitle;
    }
    if (payload.seoMeta.metaDescription !== undefined) {
      updateFields["seoMeta.metaDescription"] = payload.seoMeta.metaDescription;
    }
    if (payload.seoMeta.focusKeyword !== undefined) {
      updateFields["seoMeta.focusKeyword"] = payload.seoMeta.focusKeyword;
    }
    if (payload.seoMeta.secondaryKeywords !== undefined) {
      updateFields["seoMeta.secondaryKeywords"] = payload.seoMeta.secondaryKeywords;
    }
  }

  return PageSeo.findOneAndUpdate(
    { slug: currentSlug },
    { $set: updateFields },
    { returnDocument: "after", upsert: true, runValidators: true }
  ).lean();
};

const deletePageSeoService = async (slug) => {
  const cleanSlug = slug.toLowerCase().trim();
  return PageSeo.findOneAndDelete({ slug: cleanSlug }).lean();
};

module.exports = {
  getPublicPageSeoService,
  getPublicFooterLinksService,
  listAllPageSeoService,
  upsertPageSeoService,
  deletePageSeoService,
};