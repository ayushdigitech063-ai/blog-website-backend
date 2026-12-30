const { AuthorEnquiry } = require("../models/AuthorEnquiry.model");
const { User } = require("../models/User.model");
const { ROLES } = require("../constants/roles");
const { createApiError } = require("../utils/ApiError");
const { generateUniqueSlug } = require("../utils/slugify");
const {
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} = require("../utils/cloudinary");

const escapeRegex = (str = "") =>
  String(str)
    .slice(0, 100)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const submitAuthorEnquiryService = async (payload, file) => {
  const normalizedEmail = payload.email.toLowerCase().trim();

  // 1. Check duplicate BEFORE touching Cloudinary
  const existingUser = await User.findOne({
    email: normalizedEmail,
  }).select("_id isDeleted");

  if (existingUser) {
    throw createApiError(
      409,
      existingUser.isDeleted
        ? "An account with this email was previously removed. Please contact support."
        : "An account with this email already exists"
    );
  }

  const pendingEnquiry = await AuthorEnquiry.findOne({
    email: normalizedEmail,
    status: "pending",
  }).select("_id");

  if (pendingEnquiry) {
    throw createApiError(
      409,
      "A pending author enquiry with this email already exists"
    );
  }

  // 2. Upload avatar to Cloudinary only after all checks pass
  let avatar = { url: payload.avatarUrl || "", publicId: null };
  let uploadedPublicId = null;

  if (file) {
    const uploaded = await uploadBufferToCloudinary(
      file.buffer,
      "authors/avatars"
    );
    uploadedPublicId = uploaded.publicId;
    avatar = {
      url: uploaded.url,
      publicId: uploaded.publicId,
    };
  }

  // 3. Save enquiry — rollback Cloudinary image if DB save fails
  try {
    const enquiry = await AuthorEnquiry.create({
      name: payload.name,
      email: normalizedEmail,
      phone: payload.phone,
      userType: payload.userType,
      avatar,
      bio: payload.bio || "",
      socialLinks: payload.socialLinks || {},
      freelancerProfiles:
        payload.userType === "freelancer"
          ? payload.freelancerProfiles || {}
          : { upwork: "", fiverr: "", freelancer: "" },
      companyDetails:
        payload.userType === "company"
          ? payload.companyDetails || {}
          : { companyName: "", websiteUrl: "", position: "" },
      status: "pending",
    });

    return enquiry;
  } catch (error) {
    if (uploadedPublicId) {
      await deleteFromCloudinary(uploadedPublicId).catch(() => {});
    }
    throw error;
  }
};

const listAuthorEnquiriesService = async (query = {}) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  const skip = (page - 1) * limit;

  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.userType) filter.userType = query.userType;

  if (query.search) {
    const safeSearch = escapeRegex(query.search.trim());
    if (safeSearch) {
      filter.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
        { "companyDetails.companyName": { $regex: safeSearch, $options: "i" } },
      ];
    }
  }

  const [enquiries, total] = await Promise.all([
    AuthorEnquiry.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("reviewedBy", "name email role")
      .populate("createdUserId", "name email role userType"),
    AuthorEnquiry.countDocuments(filter),
  ]);

  return {
    enquiries,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
};

const getAuthorEnquiryByIdService = async (enquiryId) => {
  const enquiry = await AuthorEnquiry.findById(enquiryId)
    .populate("reviewedBy", "name email role")
    .populate("createdUserId", "name email role userType");

  if (!enquiry) {
    throw createApiError(404, "Author enquiry not found");
  }

  return enquiry;
};

const approveAuthorEnquiryService = async (enquiryId, payload, adminUser) => {
  // Atomically claim the enquiry to prevent double-approval race conditions
  const enquiry = await AuthorEnquiry.findOneAndUpdate(
    { _id: enquiryId, status: "pending" },
    { $set: { status: "processing" } },
    { new: true }
  );

  if (!enquiry) {
    const exists = await AuthorEnquiry.findById(enquiryId).select("status");
    if (!exists) {
      throw createApiError(404, "Author enquiry not found");
    }
    throw createApiError(409, `Enquiry has already been ${exists.status}`);
  }

  try {
    const existingUser = await User.findOne({
      email: enquiry.email,
    }).select("_id isDeleted");

    if (existingUser) {
      throw createApiError(
        409,
        existingUser.isDeleted
          ? "A previously removed account with this email already exists in the system"
          : "A user with this email already exists in the system"
      );
    }

    // Generate unique slug so public author profile & blog routes work
    const slug = await generateUniqueSlug(User, enquiry.name);

    // Create actual Author user (User pre-save hook hashes password)
    const newUser = await User.create({
      name: enquiry.name,
      slug,
      email: enquiry.email,
      phone: enquiry.phone,
      password: payload.password,
      role: ROLES.AUTHOR,
      userType: enquiry.userType,
      avatar: enquiry.avatar?.url || "",
      bio: enquiry.bio || "",
      socialLinks: enquiry.socialLinks,
      freelancerProfiles: enquiry.freelancerProfiles,
      companyDetails: enquiry.companyDetails,
      isActive: true,
      createdBy: adminUser._id,
      updatedBy: adminUser._id,
    });

    enquiry.status = "approved";
    enquiry.reviewedBy = adminUser._id;
    enquiry.reviewedAt = new Date();
    enquiry.createdUserId = newUser._id;
    await enquiry.save();

    const safeUser = await User.findById(newUser._id).select(
      "-password -refreshToken"
    );

    return {
      enquiry,
      author: safeUser,
    };
  } catch (error) {
    // Revert lock back to pending if approval fails
    await AuthorEnquiry.findByIdAndUpdate(enquiryId, {
      $set: { status: "pending" },
    }).catch(() => {});
    throw error;
  }
};

const rejectAuthorEnquiryService = async (enquiryId, payload, adminUser) => {
  const enquiry = await AuthorEnquiry.findOneAndUpdate(
    { _id: enquiryId, status: "pending" },
    {
      $set: {
        status: "rejected",
        rejectionReason: payload.rejectionReason,
        reviewedBy: adminUser._id,
        reviewedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!enquiry) {
    const exists = await AuthorEnquiry.findById(enquiryId).select("status");
    if (!exists) {
      throw createApiError(404, "Author enquiry not found");
    }
    throw createApiError(400, `Enquiry has already been ${exists.status}`);
  }

  return enquiry;
};

module.exports = {
  submitAuthorEnquiryService,
  listAuthorEnquiriesService,
  getAuthorEnquiryByIdService,
  approveAuthorEnquiryService,
  rejectAuthorEnquiryService,
};