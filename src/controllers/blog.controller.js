const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const {
  createBlogService,
  listBlogsService,
  getBlogByIdOrSlugService,
  updateBlogService,
  softDeleteBlogService,
  getLatestBlogsService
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
  const data = await listBlogsService(req.query, req.user);
  return sendResponse(res, 200, data, "Blogs fetched successfully");
});

const listPublicBlogs = asyncHandler(async (req, res) => {
  const data = await listBlogsService(req.query, null);
  return sendResponse(res, 200, data, "Published blogs fetched successfully");
});

const getBlogDetails = asyncHandler(async (req, res) => {
  const blog = await getBlogByIdOrSlugService(req.params.idOrSlug);
  return sendResponse(res, 200, { blog }, "Blog details fetched");
});

const updateBlog = asyncHandler(async (req, res) => {
  const blog = await updateBlogService(
    req.params.id,
    req.validatedData.body,
    req.file,
    req.user
  );
  return sendResponse(res, 200, { blog }, "Blog updated successfully");
});

const softDeleteBlog = asyncHandler(async (req, res) => {
  const blog = await softDeleteBlogService(req.params.id, req.user);
  return sendResponse(res, 200, { blog }, "Blog deleted successfully");
});

const getLatestBlogs = asyncHandler(async (req, res) => {
  const blogs = await getLatestBlogsService(req.query);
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
  getBlogDetails,
  updateBlog,
  softDeleteBlog,
  getLatestBlogs
};