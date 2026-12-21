const mongoose = require("mongoose");
const { createSlug } = require("../utils/slugify");

const subCategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    seoMeta: {
      metaTitle: { type: String, trim: true, maxlength: 70, default: "" },
      metaDescription: { type: String, trim: true, maxlength: 160, default: "" },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

subCategorySchema.pre("validate", function () {
  if (this.isModified("name") && this.name) {
    this.slug = createSlug(this.name);
  }
});

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    subCategories: {
      type: [subCategorySchema],
      default: [],
    },
    showInNavbar: {
      type: Boolean,
      default: false,
    },
    navbarOrder: {
      type: Number,
      min: 1,
      max: 7,
      default: null,
    },
    seoMeta: {
      metaTitle: { type: String, trim: true, maxlength: 70, default: "" },
      metaDescription: { type: String, trim: true, maxlength: 160, default: "" },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

categorySchema.pre("validate", function () {
  if (this.isModified("name") && this.name) {
    this.slug = createSlug(this.name);
  }
  if (!this.showInNavbar) {
    this.navbarOrder = null;
  }
});

const Category = mongoose.model("Category", categorySchema);

module.exports = { Category };