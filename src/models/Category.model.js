const mongoose = require("mongoose");
const { createSlug } = require("../utils/slugify");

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
    icon: {
      type: String,
      trim: true,
      default: "",
    },
    // null = Main Category | ObjectId = Subcategory
    parentCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
      index: true,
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
      metaTitle: { type: String, trim: true, default: "" },
      metaDescription: { type: String, trim: true, default: "" },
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
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual populate: Main category fetch karte waqt uski subcategories auto-attach karne ke liye
categorySchema.virtual("subcategories", {
  ref: "Category",
  localField: "_id",
  foreignField: "parentCategory",
});

// Async pre-validate hook (Mongoose 8+ compatible, no `next` callback)
categorySchema.pre("validate", async function () {
  if (this.isModified("name") && this.name) {
    this.slug = createSlug(this.name);
  }
  // Agar showInNavbar false hai, to navbarOrder automatically null kar do
  if (!this.showInNavbar) {
    this.navbarOrder = null;
  }
});

const Category = mongoose.model("Category", categorySchema);

module.exports = { Category };