const mongoose = require("mongoose");

const aboutUsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "about_us",
      unique: true,
      immutable: true,
    },
    badgeText: { type: String, trim: true, maxlength: 60, default: "" },
    title: { type: String, trim: true, maxlength: 150, required: true },
    description: { type: String, trim: true, maxlength: 1200, default: "" },

    cta: {
      label: { type: String, trim: true, maxlength: 40, default: "" },
      link: { type: String, trim: true, maxlength: 300, default: "" },
    },

    image: {
      url: { type: String, trim: true, default: "" },
      publicId: { type: String, trim: true, default: "" },
    },

    isActive: { type: Boolean, default: true, index: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

const AboutUs = mongoose.model("AboutUs", aboutUsSchema);

module.exports = { AboutUs };