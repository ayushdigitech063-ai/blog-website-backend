const mongoose = require("mongoose");

const faqSchema = new mongoose.Schema(
  {
    question: { type: String, trim: true, required: true },
    answer: { type: String, trim: true, required: true },
  },
  { _id: false }
);

const categoryItemSchema = new mongoose.Schema(
  {
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    subcategories: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "SubCategory",
      },
    ],
  },
  { _id: false }
);

const blogSchema = new mongoose.Schema(
  {
    // Main Blog Title (blog-title)
    title: {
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
      index: true,
    },
    categories: {
      type: [categoryItemSchema],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "At least one category is required",
      },
    },
    shortDescription: {
      type: String,
      required: true,
      trim: true,
    },
    content: {
      type: String,
      required: true,
    },

    // Media
    featuredImage: {
      url: { type: String, required: true, trim: true },
      publicId: { type: String, default: null },
      altText: { type: String, trim: true, default: "" },
      sizeOption: { type: String, trim: true, default: "original" },
    },
    contentImages: {
      type: [String],
      default: [],
    },

    // SEO Details
    metaTitle: {
      type: String,
      trim: true,
      maxlength: 70,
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
    metaDescription: {
      type: String,
      trim: true,
      maxlength: 160,
      default: "",
    },

    // FAQs
    faqs: {
      type: [faqSchema],
      default: [],
    },

    // Author Assignment
    authorType: {
      type: String,
      enum: ["user", "guest"],
      default: "user",
      index: true,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    guestAuthor: {
      showDetails: { type: Boolean, default: false },
      showEmail: { type: Boolean, default: false },
      showPhone: { type: Boolean, default: false },
      name: { type: String, trim: true, default: "Guest User" },
      email: { type: String, lowercase: true, trim: true, default: "" },
      phone: { type: String, trim: true, default: "" },
      socialProfiles: {
        linkedin: { type: String, trim: true, default: "" },
        twitter: { type: String, trim: true, default: "" },
        instagram: { type: String, trim: true, default: "" },
        facebook: { type: String, trim: true, default: "" },
        website: { type: String, trim: true, default: "" },
      },
    },

    // Source Tracking
    source: {
      type: String,
      enum: ["internal", "guest"],
      default: "internal",
    },
    guestEnquiryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GuestBlogEnquiry",
      default: null,
    },

    // Publishing Status
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
      index: true,
    },
    publishedAt: {
      type: Date,
      default: null,
    },

    // Soft Delete & Audit
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

const Blog = mongoose.model("Blog", blogSchema);

module.exports = { Blog };