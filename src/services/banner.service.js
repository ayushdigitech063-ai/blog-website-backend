const { Banner } = require("../models/Banner.model");
const { createApiError } = require("../utils/ApiError");
const {
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} = require("../utils/cloudinary");


const getPublicBannerByPageService = async (page) => {
  const banner = await Banner.findOne({ page, isActive: true })
    .select("-updatedBy -__v")
    .lean();

  if (!banner) {
    throw createApiError(404, `No active banner found for page: ${page}`);
  }
  return banner;
};

const listBannersService = async (isPublic = false) => {
  const filter = isPublic ? { isActive: true } : {};
  const projection = isPublic ? "-updatedBy -__v -backgroundImage.publicId -isActive -createdAt -updatedAt" : "-__v";

  let query = Banner.find(filter).select(projection).sort({ page: 1 });
  if (!isPublic) {
    query = query.populate("updatedBy", "name email role");
  }

  return query.lean();
};

const upsertBannerService = async (page, payload, file, actorId) => {
  const existing = await Banner.findOne({ page }).lean();
  const oldPublicId = existing?.backgroundImage?.publicId || "";

 
  if (!existing && !payload.title) {
    throw createApiError(
      400,
      "Title is required when creating a banner for the first time"
    );
  }

  let newlyUploadedPublicId = "";
  let shouldDeleteOldImage = false;

  const updateData = {
    page,
    updatedBy: actorId,
  };

  if (payload.title !== undefined) updateData.title = payload.title;
  if (payload.badgeText !== undefined) updateData.badgeText = payload.badgeText;
  if (payload.highlightText !== undefined) updateData.highlightText = payload.highlightText;
  if (payload.subtitle !== undefined) updateData.subtitle = payload.subtitle;
  if (payload.stats !== undefined) updateData.stats = payload.stats;
  if (payload.isActive !== undefined) updateData.isActive = payload.isActive;

  if (payload.primaryCta !== undefined) {
    if (payload.primaryCta.label !== undefined) {
      updateData["primaryCta.label"] = payload.primaryCta.label;
    }
    if (payload.primaryCta.link !== undefined) {
      updateData["primaryCta.link"] = payload.primaryCta.link;
    }
  }

  if (payload.secondaryCta !== undefined) {
    if (payload.secondaryCta.label !== undefined) {
      updateData["secondaryCta.label"] = payload.secondaryCta.label;
    }
    if (payload.secondaryCta.link !== undefined) {
      updateData["secondaryCta.link"] = payload.secondaryCta.link;
    }
  }

  try {

    if (file) {
      if (!file.buffer) {
        throw createApiError(400, "Invalid uploaded image file");
      }

      const uploaded = await uploadBufferToCloudinary(file.buffer, "banners");
      if (!uploaded?.url || !uploaded?.publicId) {
        throw createApiError(500, "Image upload to Cloudinary failed");
      }

      newlyUploadedPublicId = uploaded.publicId;
      updateData.backgroundImage = {
        url: uploaded.url,
        publicId: uploaded.publicId,
      };

      // Delete old image ONLY after MongoDB save succeeds
      if (oldPublicId && oldPublicId !== newlyUploadedPublicId) {
        shouldDeleteOldImage = true;
      }
    }
    // CASE B: No new file, admin explicitly asked to remove the existing image
    else if (
      payload.removeBackgroundImage === true ||
      payload.removeBackgroundImage === "true"
    ) {
      updateData.backgroundImage = { url: "", publicId: "" };
      if (oldPublicId) {
        shouldDeleteOldImage = true;
      }
    }
    // CASE C: No new file & not removing -> keep existing image untouched

    const banner = await Banner.findOneAndUpdate(
      { page },
      { $set: updateData },
      { new: true, upsert: true, runValidators: true }
    )
      .populate("updatedBy", "name email role")
      .lean();

    // DB save succeeded -> safely delete old Cloudinary image if replaced/removed
    if (shouldDeleteOldImage && oldPublicId) {
      await deleteFromCloudinary(oldPublicId).catch((err) => {
        console.error(
          `Failed to delete old banner image (${oldPublicId}):`,
          err.message
        );
      });
    }

    return banner;
  } catch (err) {
    // DB save failed after uploading a new image -> rollback new upload to prevent orphan files
    if (newlyUploadedPublicId) {
      await deleteFromCloudinary(newlyUploadedPublicId).catch((cleanupErr) => {
        console.error(
          `Failed to rollback uploaded banner image (${newlyUploadedPublicId}):`,
          cleanupErr.message
        );
      });
    }
    throw err;
  }
};

module.exports = {
  getPublicBannerByPageService,
  listBannersService,
  upsertBannerService,
};