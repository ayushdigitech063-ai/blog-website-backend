const { SiteInfo } = require("../models/SiteInfo.model");

const DEFAULT_SITE_INFO = {
  email: "",
  phoneNumbers: [],
  socialLinks: {
    facebook: "",
    instagram: "",
    linkedin: "",
    twitter: "",
    youtube: "",
    website: "",
  },
};

const getSiteInfoService = async (isPublic = true) => {
  const query = SiteInfo.findOne({ key: "default" });

  if (isPublic) {
    query.select("email phoneNumbers socialLinks updatedAt -_id");
  } else {
    query.populate("updatedBy", "name email role");
  }

  const info = await query.lean();
  return info || DEFAULT_SITE_INFO;
};

const upsertSiteInfoService = async (payload, currentUser) => {
  const updateData = { updatedBy: currentUser._id };

  if (payload.email !== undefined) {
    updateData.email = payload.email;
  }

  if (payload.phoneNumbers !== undefined) {
    updateData.phoneNumbers = payload.phoneNumbers;
  }

  if (payload.socialLinks !== undefined) {
    Object.entries(payload.socialLinks).forEach(([platform, url]) => {
      if (url !== undefined) {
        updateData[`socialLinks.${platform}`] = url;
      }
    });
  }

  const info = await SiteInfo.findOneAndUpdate(
    { key: "default" },
    { $set: updateData, $setOnInsert: { key: "default" } },
    { new: true, upsert: true, runValidators: true }
  ).populate("updatedBy", "name email role");

  return info;
};

module.exports = {
  getSiteInfoService,
  upsertSiteInfoService,
};