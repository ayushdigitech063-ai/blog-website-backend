const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const { createApiError } = require("../utils/ApiError");
const {
  getPublicPageSeoService,
  getPublicFooterLinksService,
  listAllPageSeoService,
  upsertPageSeoService,
  deletePageSeoService,
} = require("../services/pageSeo.service");

const getPublicPageSeo = asyncHandler(async (req, res) => {
  const data = await getPublicPageSeoService(req.validatedData.params.slug);
  if (!data) {
    throw createApiError(404, "Page SEO not found");
  }
  return sendResponse(res, 200, data, "Page SEO fetched successfully");
});

const getPublicFooterLinks = asyncHandler(async (req, res) => {
  const links = await getPublicFooterLinksService();
  return sendResponse(res, 200, { links }, "Footer quick links fetched successfully");
});

const listAllPageSeo = asyncHandler(async (req, res) => {
  const pages = await listAllPageSeoService();
  return sendResponse(res, 200, { pages }, "Page SEO list fetched successfully");
});

const upsertPageSeo = asyncHandler(async (req, res) => {
  const page = await upsertPageSeoService(
    req.validatedData.params.slug,
    req.validatedData.body,
    req.user
  );
  return sendResponse(res, 200, { page }, "Page SEO saved successfully");
});

const deletePageSeo = asyncHandler(async (req, res) => {
  const deleted = await deletePageSeoService(req.validatedData.params.slug);
  if (!deleted) {
    throw createApiError(404, "Page SEO not found");
  }
  return sendResponse(res, 200, null, "Page SEO deleted successfully");
});

module.exports = {
  getPublicPageSeo,
  getPublicFooterLinks,
  listAllPageSeo,
  upsertPageSeo,
  deletePageSeo,
};