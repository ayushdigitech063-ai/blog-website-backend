const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const { createApiError } = require("../utils/ApiError");
const {
  getPublicAboutUsService,
  getAdminAboutUsService,
  upsertAboutUsService,
} = require("../services/aboutUs.service");

const getPublicAboutUs = asyncHandler(async (req, res) => {
  const aboutUs = await getPublicAboutUsService();
  return sendResponse(res, 200, { aboutUs }, "About Us fetched successfully");
});

const getAdminAboutUs = asyncHandler(async (req, res) => {
  const aboutUs = await getAdminAboutUsService();
  return sendResponse(res, 200, { aboutUs }, "About Us fetched successfully");
});

const upsertAboutUs = asyncHandler(async (req, res) => {
  if (!req.file && Object.keys(req.validatedData.body).length === 0) {
    throw createApiError(400, "At least one field or image must be provided");
  }

  const aboutUs = await upsertAboutUsService(
    req.validatedData.body,
    req.file,
    req.user._id
  );
  return sendResponse(res, 200, { aboutUs }, "About Us saved successfully");
});

module.exports = {
  getPublicAboutUs,
  getAdminAboutUs,
  upsertAboutUs,
};