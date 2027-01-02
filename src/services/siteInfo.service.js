const { SiteInfo } = require("../models/SiteInfo.model");

const DEFAULT_PUBLIC_SITE_INFO = {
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
  footerDescription: "",
};

const DEFAULT_ADMIN_SITE_INFO = {
  ...DEFAULT_PUBLIC_SITE_INFO,
  navbarCategoryLimit: 5,
  footerCategoryLimit: 5,
};

const getSiteInfoService = async (isPublic = true) => {
  const query = SiteInfo.findOne({ key: "default" });

  if (isPublic) {
    // Public API hides navbarCategoryLimit & footerCategoryLimit
    query.select("email phoneNumbers socialLinks footerDescription updatedAt -_id");
  } else {
    query.populate("updatedBy", "name email role");
  }

  const info = await query.lean();
  return info || (isPublic ? DEFAULT_PUBLIC_SITE_INFO : DEFAULT_ADMIN_SITE_INFO);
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

  if (payload.footerDescription !== undefined) {
    updateData.footerDescription = payload.footerDescription;
  }

  if (payload.navbarCategoryLimit !== undefined) {
    updateData.navbarCategoryLimit = payload.navbarCategoryLimit;
  }

  if (payload.footerCategoryLimit !== undefined) {
    updateData.footerCategoryLimit = payload.footerCategoryLimit;
  }

  const info = await SiteInfo.findOneAndUpdate(
    { key: "default" },
    { $set: updateData, $setOnInsert: { key: "default" } },
    { returnDocument: "after", upsert: true, runValidators: true }
  ).populate("updatedBy", "name email role");

  return info;
};

module.exports = {
  getSiteInfoService,
  upsertSiteInfoService,
};