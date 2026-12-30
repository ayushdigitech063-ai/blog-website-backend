const mongoose = require("mongoose");

const keywordItemSchema = new mongoose.Schema(
  {
    keyword: {
      type: String,
      required: true,
      trim: true,
    },
    phrases: {
      type: [String],
      default: [],
    },
    order: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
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

const writeForUsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "default",
      unique: true,
    },
    heading: {
      type: String,
      trim: true,
      default: "Find Guest Blogging Opportunities (Advanced Google Search)",
    },
    subHeading: {
      type: String,
      trim: true,
      default: "Google Advanced Search for finding guest blogging opportunities.",
    },
    description: {
      type: String,
      trim: true,
      default: 'Keyword or Topic + "write for us" Examples mentioned below',
    },
    keywords: {
      type: [keywordItemSchema],
      default: [],
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

const WriteForUs = mongoose.model("WriteForUs", writeForUsSchema);

module.exports = { WriteForUs };