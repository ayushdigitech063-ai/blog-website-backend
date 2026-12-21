const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const {
  getSiteInfoService,
  upsertSiteInfoService,
} = require("../services/siteInfo.service");

const getPublicSiteInfo = asyncHandler(async (req, res) => {
  const siteInfo = await getSiteInfoService(true);
  return sendResponse(res, 200, { siteInfo }, "Site info fetched successfully");
});

const getAdminSiteInfo = asyncHandler(async (req, res) => {
  const siteInfo = await getSiteInfoService(false);
  return sendResponse(res, 200, { siteInfo }, "Site info fetched successfully");
});

const updateSiteInfo = asyncHandler(async (req, res) => {
  const siteInfo = await upsertSiteInfoService(
    req.validatedData.body,
    req.user
  );
  return sendResponse(res, 200, { siteInfo }, "Site info updated successfully");
});

module.exports = {
  getPublicSiteInfo,
  getAdminSiteInfo,
  updateSiteInfo,
};