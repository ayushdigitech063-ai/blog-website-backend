const mongoose = require("mongoose");

const pageSeoSchema = new mongoose.Schema(
  {
    pageName: {
      type: String,
      required: true,
      trim: true, // Admin panel readable name: e.g., "Offers & Pricing"
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true, // e.g., "home", "about-us", "offers", "become-an-author"
    },
    seoMeta: {
      metaTitle: {
        type: String,
        trim: true,
        maxlength: 70,
        default: "",
      },
      metaDescription: {
        type: String,
        trim: true,
        maxlength: 160,
        default: "",
      },
      focusKeyword: {
        type: String,
        trim: true,
        default: "",
      },
      secondaryKeywords: {
        type: [String],
        default: [],
      },
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

const PageSeo = mongoose.model("PageSeo", pageSeoSchema);

module.exports = { PageSeo };