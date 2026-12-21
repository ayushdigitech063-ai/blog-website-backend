const mongoose = require("mongoose");

const authorEnquirySchema = new mongoose.Schema(
  {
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
    userType: {
      type: String,
      enum: ["individual", "freelancer", "company"],
      required: true,
      index: true,
    },
    avatar: {
      url: { type: String, trim: true, default: "" },
      publicId: { type: String, trim: true, default: null },
    },
    bio: {
      type: String,
      trim: true,
      default: "",
    },
    socialLinks: {
      linkedin: { type: String, trim: true, default: "" },
      twitter: { type: String, trim: true, default: "" },
      facebook: { type: String, trim: true, default: "" },
      youtube: { type: String, trim: true, default: "" },
      instagram: { type: String, trim: true, default: "" },
      website: { type: String, trim: true, default: "" },
    },
    freelancerProfiles: {
      upwork: { type: String, trim: true, default: "" },
      fiverr: { type: String, trim: true, default: "" },
      freelancer: { type: String, trim: true, default: "" },
    },
    companyDetails: {
      companyName: { type: String, trim: true, default: "" },
      websiteUrl: { type: String, trim: true, default: "" },
      position: { type: String, trim: true, default: "" },
    },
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
    createdUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

authorEnquirySchema.index({ email: 1, status: 1 });

const AuthorEnquiry = mongoose.model("AuthorEnquiry", authorEnquirySchema);

module.exports = { AuthorEnquiry };