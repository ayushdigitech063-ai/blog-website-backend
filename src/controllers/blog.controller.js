const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const { createApiError } = require("../utils/ApiError");
const {
  createBlogService,
  listBlogsService,
  getPublicBlogByIdOrSlugService,
  getBlogByIdOrSlugService,
  updateBlogService,
  softDeleteBlogService,
  getLatestBlogsService,
} = require("../services/blog.service");

const createBlog = asyncHandler(async (req, res) => {
  const blog = await createBlogService(
    req.validatedData.body,
    req.file,
    req.user
  );
  return sendResponse(res, 201, { blog }, "Blog created successfully");
});

const listBlogs = asyncHandler(async (req, res) => {
  const data = await listBlogsService(req.validatedData.query, req.user);
  return sendResponse(res, 200, data, "Blogs fetched successfully");
});

const listPublicBlogs = asyncHandler(async (req, res) => {
  const data = await listBlogsService(req.validatedData.query, null);
  return sendResponse(res, 200, data, "Published blogs fetched successfully");
});

const getPublicBlogDetails = asyncHandler(async (req, res) => {
  const blog = await getPublicBlogByIdOrSlugService(
    req.validatedData.params.idOrSlug
  );
  return sendResponse(res, 200, { blog }, "Blog details fetched");
});

const getBlogDetails = asyncHandler(async (req, res) => {
  const blog = await getBlogByIdOrSlugService(
    req.validatedData.params.idOrSlug,
    req.user
  );
  return sendResponse(res, 200, { blog }, "Blog details fetched");
});

const updateBlog = asyncHandler(async (req, res) => {
  if (!req.file && Object.keys(req.validatedData.body).length === 0) {
    throw createApiError(
      400,
      "At least one field or featured image must be provided for update"
    );
  }
  const blog = await updateBlogService(
    req.validatedData.params.id,
    req.validatedData.body,
    req.file,
    req.user
  );
  return sendResponse(res, 200, { blog }, "Blog updated successfully");
});

const softDeleteBlog = asyncHandler(async (req, res) => {
  const blog = await softDeleteBlogService(
    req.validatedData.params.id,
    req.user
  );
  return sendResponse(res, 200, { blog }, "Blog deleted successfully");
});

const getLatestBlogs = asyncHandler(async (req, res) => {
  const blogs = await getLatestBlogsService(req.validatedData.query);
  return sendResponse(
    res,
    200,
    { blogs },
    "Latest blogs fetched successfully"
  );
});

module.exports = {
  createBlog,
  listBlogs,
  listPublicBlogs,
  getPublicBlogDetails,
  getBlogDetails,
  updateBlog,
  softDeleteBlog,
  getLatestBlogs,
};