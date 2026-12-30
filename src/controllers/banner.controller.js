const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const { createApiError } = require("../utils/ApiError");
const {
  getPublicBannerByPageService,
  listBannersService,
  upsertBannerService,
} = require("../services/banner.service");

const getPublicBannerByPage = asyncHandler(async (req, res) => {
  const banner = await getPublicBannerByPageService(
    req.validatedData.params.page
  );
  return sendResponse(res, 200, { banner }, "Banner fetched successfully");
});

const listPublicBanners = asyncHandler(async (req, res) => {
  const banners = await listBannersService(true);
  return sendResponse(
    res,
    200,
    { banners },
    "Active banners fetched successfully"
  );
});

const listAdminBanners = asyncHandler(async (req, res) => {
  const banners = await listBannersService(false);
  return sendResponse(res, 200, { banners }, "Banners fetched successfully");
});

const upsertBanner = asyncHandler(async (req, res) => {
  if (!req.file && Object.keys(req.validatedData.body).length === 0) {
    throw createApiError(
      400,
      "At least one field or background image must be provided"
    );
  }

  const banner = await upsertBannerService(
    req.validatedData.params.page,
    req.validatedData.body,
    req.file,
    req.user._id
  );
  return sendResponse(
    res,
    200,
    { banner },
    `Banner saved for ${req.validatedData.params.page}`
  );
});

module.exports = {
  getPublicBannerByPage,
  listPublicBanners,
  listAdminBanners,
  upsertBanner,
};