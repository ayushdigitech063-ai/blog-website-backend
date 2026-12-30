const mongoose = require("mongoose");

const BANNER_PAGES = [
  "landing",
  "about_us",
  "become_author",
  "offers",
  "write_for_us",
];

const statItemSchema = new mongoose.Schema(
  {
    value: { type: String, trim: true, maxlength: 30, required: true },
    label: { type: String, trim: true, maxlength: 50, required: true },
  },
  { _id: false }
);

const ctaButtonSchema = new mongoose.Schema(
  {
    label: { type: String, trim: true, maxlength: 40, default: "" },
    link: { type: String, trim: true, maxlength: 300, default: "" },
  },
  { _id: false }
);

const bannerSchema = new mongoose.Schema(
  {
    page: {
      type: String,
      enum: BANNER_PAGES,
      required: true,
      unique: true,
      index: true,
    },
    badgeText: { type: String, trim: true, maxlength: 60, default: "" },
    title: { type: String, trim: true, maxlength: 120, required: true },
    highlightText: { type: String, trim: true, maxlength: 80, default: "" },
    subtitle: { type: String, trim: true, maxlength: 300, default: "" },

    primaryCta: { type: ctaButtonSchema, default: () => ({}) },
    secondaryCta: { type: ctaButtonSchema, default: () => ({}) },

    backgroundImage: {
      url: { type: String, trim: true, default: "" },
      publicId: { type: String, trim: true, default: "" },
    },

    stats: {
      type: [statItemSchema],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 5,
        message: "A banner can have at most 5 stat items",
      },
    },

    isActive: { type: Boolean, default: true, index: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

// Fast lookup for public route: { page, isActive: true }
bannerSchema.index({ page: 1, isActive: 1 });

const Banner = mongoose.model("Banner", bannerSchema);

module.exports = { Banner, BANNER_PAGES };