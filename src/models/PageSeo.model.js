const mongoose = require("mongoose");

const pageSeoSchema = new mongoose.Schema(
  {
    pageName: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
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
    showInFooter: {
      type: Boolean,
      default: false,
    },
    footerOrder: {
      type: Number,
      default: 0,
      min: 0,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

pageSeoSchema.index({ showInFooter: 1, footerOrder: 1 });

const PageSeo = mongoose.model("PageSeo", pageSeoSchema);

module.exports = { PageSeo };