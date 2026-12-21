const { AuthorEnquiry } = require("../models/AuthorEnquiry.model");
const { User } = require("../models/User.model");
const { ROLES } = require("../constants/roles");
const { createApiError } = require("../utils/ApiError");
const {
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} = require("../utils/cloudinary");

const submitAuthorEnquiryService = async (payload, file) => {
  const normalizedEmail = payload.email.toLowerCase().trim();

  // 1. Check duplicate BEFORE touching Cloudinary
  const existingUser = await User.findOne({
    email: normalizedEmail,
    isDeleted: { $ne: true },
  }).select("_id");

  if (existingUser) {
    throw createApiError(409, "An account with this email already exists");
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
    filter.$or = [
      { name: { $regex: query.search, $options: "i" } },
      { email: { $regex: query.search, $options: "i" } },
      { "companyDetails.companyName": { $regex: query.search, $options: "i" } },
    ];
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
  const enquiry = await AuthorEnquiry.findById(enquiryId);
  if (!enquiry) {
    throw createApiError(404, "Author enquiry not found");
  }

  if (enquiry.status !== "pending") {
    throw createApiError(400, `Enquiry has already been ${enquiry.status}`);
  }

  const existingUser = await User.findOne({
    email: enquiry.email,
    isDeleted: { $ne: true },
  }).select("_id");

  if (existingUser) {
    throw createApiError(
      409,
      "A user with this email already exists in the system"
    );
  }

  // Create actual Author user (User pre-save hook hashes password)
  const newUser = await User.create({
    name: enquiry.name,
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
};

const rejectAuthorEnquiryService = async (enquiryId, payload, adminUser) => {
  const enquiry = await AuthorEnquiry.findById(enquiryId);
  if (!enquiry) {
    throw createApiError(404, "Author enquiry not found");
  }

  if (enquiry.status !== "pending") {
    throw createApiError(400, `Enquiry has already been ${enquiry.status}`);
  }

  enquiry.status = "rejected";
  enquiry.rejectionReason = payload.rejectionReason;
  enquiry.reviewedBy = adminUser._id;
  enquiry.reviewedAt = new Date();
  await enquiry.save();

  return enquiry;
};

module.exports = {
  submitAuthorEnquiryService,
  listAuthorEnquiriesService,
  getAuthorEnquiryByIdService,
  approveAuthorEnquiryService,
  rejectAuthorEnquiryService,
};