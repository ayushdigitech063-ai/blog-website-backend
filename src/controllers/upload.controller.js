const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const { createApiError } = require("../utils/ApiError");
const { uploadBufferToCloudinary } = require("../utils/cloudinary");

const uploadEditorImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw createApiError(400, "Please upload an image file");
  }

  const uploaded = await uploadBufferToCloudinary(
    req.file.buffer,
    "blogs/content"
  );

  return sendResponse(
    res,
    200,
    {
      url: uploaded.url,
      publicId: uploaded.publicId,
    },
    "Image uploaded successfully"
  );
});

module.exports = { uploadEditorImage };