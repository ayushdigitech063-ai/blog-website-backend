const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const {
  submitGuestBlogService,
  listGuestBlogEnquiriesService,
  getGuestBlogEnquiryByIdService,
  approveGuestBlogEnquiryService,
  rejectGuestBlogEnquiryService,
} = require("../services/guestBlog.service");

const submitGuestBlog = asyncHandler(async (req, res) => {
  const enquiry = await submitGuestBlogService(
    req.validatedData.body,
    req.file
  );
  return sendResponse(
    res,
    201,
    { enquiry },
    "Blog enquiry submitted successfully. Our team will review it soon."
  );
});

const listGuestBlogEnquiries = asyncHandler(async (req, res) => {
  const data = await listGuestBlogEnquiriesService(req.validatedData.query);
  return sendResponse(res, 200, data, "Guest blog enquiries fetched");
});

const getGuestBlogEnquiryById = asyncHandler(async (req, res) => {
  const enquiry = await getGuestBlogEnquiryByIdService(
    req.validatedData.params.id
  );
  return sendResponse(res, 200, { enquiry }, "Enquiry details fetched");
});

const approveGuestBlogEnquiry = asyncHandler(async (req, res) => {
  const data = await approveGuestBlogEnquiryService(
    req.validatedData.params.id,
    req.validatedData?.body || {},
    req.file,
    req.user
  );
  return sendResponse(
    res,
    200,
    data,
    "Guest blog approved and published successfully"
  );
});

const rejectGuestBlogEnquiry = asyncHandler(async (req, res) => {
  const enquiry = await rejectGuestBlogEnquiryService(
    req.validatedData.params.id,
    req.validatedData?.body?.rejectionReason || "",
    req.user
  );
  return sendResponse(res, 200, { enquiry }, "Guest blog enquiry rejected");
});

module.exports = {
  submitGuestBlog,
  listGuestBlogEnquiries,
  getGuestBlogEnquiryById,
  approveGuestBlogEnquiry,
  rejectGuestBlogEnquiry,
};