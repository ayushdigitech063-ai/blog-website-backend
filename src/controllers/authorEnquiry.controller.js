const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const {
  submitAuthorEnquiryService,
  listAuthorEnquiriesService,
  getAuthorEnquiryByIdService,
  approveAuthorEnquiryService,
  rejectAuthorEnquiryService,
} = require("../services/authorEnquiry.service");

const submitAuthorEnquiry = asyncHandler(async (req, res) => {
  const enquiry = await submitAuthorEnquiryService(
    req.validatedData.body,
    req.file
  );
  return sendResponse(
    res,
    201,
    { enquiry },
    "Author enquiry submitted successfully"
  );
});

const listAuthorEnquiries = asyncHandler(async (req, res) => {
  const data = await listAuthorEnquiriesService(req.validatedData.query);
  return sendResponse(res, 200, data, "Author enquiries fetched successfully");
});

const getAuthorEnquiryDetails = asyncHandler(async (req, res) => {
  const enquiry = await getAuthorEnquiryByIdService(
    req.validatedData.params.id
  );
  return sendResponse(
    res,
    200,
    { enquiry },
    "Author enquiry details fetched successfully"
  );
});

const approveAuthorEnquiry = asyncHandler(async (req, res) => {
  const data = await approveAuthorEnquiryService(
    req.validatedData.params.id,
    req.validatedData.body,
    req.user
  );
  return sendResponse(
    res,
    200,
    data,
    "Author enquiry approved and user account created"
  );
});

const rejectAuthorEnquiry = asyncHandler(async (req, res) => {
  const enquiry = await rejectAuthorEnquiryService(
    req.validatedData.params.id,
    req.validatedData.body,
    req.user
  );
  return sendResponse(res, 200, { enquiry }, "Author enquiry rejected");
});

module.exports = {
  submitAuthorEnquiry,
  listAuthorEnquiries,
  getAuthorEnquiryDetails,
  approveAuthorEnquiry,
  rejectAuthorEnquiry,
};