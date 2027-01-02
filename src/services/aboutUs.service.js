const { AboutUs } = require("../models/AboutUs.model");
const { createApiError } = require("../utils/ApiError");
const {
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} = require("../utils/cloudinary");

const ABOUT_US_KEY = "about_us";

const getPublicAboutUsService = async () => {
  const aboutUs = await AboutUs.findOne({ key: ABOUT_US_KEY, isActive: true })
    .select("-key -updatedBy -__v -image.publicId -isActive -createdAt -updatedAt")
    .lean();

  if (!aboutUs) {
    throw createApiError(404, "About Us section not found");
  }
  return aboutUs;
};

const getAdminAboutUsService = async () => {
  const aboutUs = await AboutUs.findOne({ key: ABOUT_US_KEY })
    .select("-__v")
    .populate("updatedBy", "name email role")
    .lean();

  return aboutUs || null;
};

// Admin: create (first time) or update About Us section
const upsertAboutUsService = async (payload, file, actorId) => {
  const existing = await AboutUs.findOne({ key: ABOUT_US_KEY }).lean();
  const oldPublicId = existing?.image?.publicId || "";

  if (!existing && !payload.title) {
    throw createApiError(
      400,
      "Title is required when creating the About Us section for the first time"
    );
  }

  let newlyUploadedPublicId = "";
  let shouldDeleteOldImage = false;

  const updateData = {
    key: ABOUT_US_KEY,
    updatedBy: actorId,
  };

  if (payload.badgeText !== undefined) updateData.badgeText = payload.badgeText;
  if (payload.title !== undefined) updateData.title = payload.title;
  if (payload.description !== undefined) updateData.description = payload.description;
  if (payload.isActive !== undefined) updateData.isActive = payload.isActive;

  if (payload.cta !== undefined) {
    if (payload.cta.label !== undefined) {
      updateData["cta.label"] = payload.cta.label;
    }
    if (payload.cta.link !== undefined) {
      updateData["cta.link"] = payload.cta.link;
    }
  }

  try {
    // CASE A: New image uploaded (first-time add OR replace)
    if (file) {
      if (!file.buffer) {
        throw createApiError(400, "Invalid uploaded image file");
      }

      const uploaded = await uploadBufferToCloudinary(file.buffer, "about-us");
      if (!uploaded?.url || !uploaded?.publicId) {
        throw createApiError(500, "Image upload to Cloudinary failed");
      }

      newlyUploadedPublicId = uploaded.publicId;
      updateData.image = {
        url: uploaded.url,
        publicId: uploaded.publicId,
      };

      if (oldPublicId && oldPublicId !== newlyUploadedPublicId) {
        shouldDeleteOldImage = true;
      }
    }
    // CASE B: Explicit image removal
    else if (payload.removeImage === true || payload.removeImage === "true") {
      updateData.image = { url: "", publicId: "" };
      if (oldPublicId) {
        shouldDeleteOldImage = true;
      }
    }
    // CASE C: No file & not removing -> keep existing image untouched

    const aboutUs = await AboutUs.findOneAndUpdate(
      { key: ABOUT_US_KEY },
      { $set: updateData },
      { returnDocument: "after", upsert: true, runValidators: true }
    )
      .populate("updatedBy", "name email role")
      .lean();

    if (shouldDeleteOldImage && oldPublicId) {
      await deleteFromCloudinary(oldPublicId).catch((err) => {
        console.error(
          `Failed to delete old About Us image (${oldPublicId}):`,
          err.message
        );
      });
    }

    return aboutUs;
  } catch (err) {
    if (newlyUploadedPublicId) {
      await deleteFromCloudinary(newlyUploadedPublicId).catch((cleanupErr) => {
        console.error(
          `Failed to rollback uploaded About Us image (${newlyUploadedPublicId}):`,
          cleanupErr.message
        );
      });
    }
    throw err;
  }
};

module.exports = {
  getPublicAboutUsService,
  getAdminAboutUsService,
  upsertAboutUsService,
};