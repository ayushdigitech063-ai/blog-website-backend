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

const guestBlogEnquirySchema = new mongoose.Schema(
  {
    // Guest Basic Info
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },

    // Multiple Categories & Subcategories
    categories: {
      type: [categoryItemSchema],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: "At least one category is required",
      },
    },

    // Blog Core
    title: {
      type: String,
      trim: true,
      default: "",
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

    // SEO Details (Optional)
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
    suggestedSlug: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    metaDescription: {
      type: String,
      trim: true,
      maxlength: 160,
      default: "",
    },

    // FAQs (Optional)
    faqs: {
      type: [faqSchema],
      default: [],
    },

    // Consent
    agreedToTerms: {
      type: Boolean,
      required: true,
      validate: {
        validator: (v) => v === true,
        message: "You must agree to Terms & Conditions and Content Guidelines",
      },
    },

    // Review / Approval Tracking
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: "",
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    publishedBlogId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Blog",
      default: null,
    },
  },
  { timestamps: true }
);

const GuestBlogEnquiry = mongoose.model(
  "GuestBlogEnquiry",
  guestBlogEnquirySchema
);

module.exports = { GuestBlogEnquiry };