const mongoose = require("mongoose");

const authorPackageHistorySchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    package: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Package",
      required: true,
    },
    packageNameSnapshot: {
      type: String,
      required: true,
    },
    planType: {
      type: String,
      enum: ["one_time", "subscription"],
      required: true,
      index: true,
    },
    billingCycle: {
      type: String,
      enum: ["one_time", "monthly", "yearly"],
      default: "one_time",
    },
    pricePaid: {
      type: Number,
      required: true,
      min: 0,
    },
    // Credit tracking per bucket
    totalCredits: {
      type: Number,
      required: true,
      min: 0,
    },
    usedCredits: {
      type: Number,
      default: 0,
      min: 0,
    },
    remainingCredits: {
      type: Number,
      required: true,
      min: 0,
      index: true,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    endDate: {
      type: Date,
      default: null, // null = one_time credits never expire
      index: true,
    },
    status: {
      type: String,
      enum: ["active", "exhausted", "expired"],
      default: "active",
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: "",
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

// Fast lookup for active buckets during blog creation
authorPackageHistorySchema.index({
  author: 1,
  status: 1,
  planType: 1,
  endDate: 1,
});

const AuthorPackageHistory = mongoose.model(
  "AuthorPackageHistory",
  authorPackageHistorySchema
);

module.exports = { AuthorPackageHistory };