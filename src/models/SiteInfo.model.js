const mongoose = require("mongoose");

const siteInfoSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "default",
      unique: true,
      immutable: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    phoneNumbers: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 2,
        message: "You can add a maximum of 2 phone numbers",
      },
    },
    socialLinks: {
      facebook: { type: String, trim: true, default: "" },
      instagram: { type: String, trim: true, default: "" },
      linkedin: { type: String, trim: true, default: "" },
      twitter: { type: String, trim: true, default: "" },
      youtube: { type: String, trim: true, default: "" },
      website: { type: String, trim: true, default: "" },
    },
    footerDescription: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
    navbarCategoryLimit: {
      type: Number,
      default: 5,
      min: 0,
      max: 20,
    },
    footerCategoryLimit: {
      type: Number,
      default: 5,
      min: 0,
      max: 20,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

const SiteInfo = mongoose.model("SiteInfo", siteInfoSchema);

module.exports = { SiteInfo };