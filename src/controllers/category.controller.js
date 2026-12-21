const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const {
  createCategoryService,
  updateCategoryService,
  toggleCategoryStatusService,
  toggleSubCategoryStatusService,
  reorderNavbarCategoriesService,
  getNavbarCategoriesService,
  getAllCategoriesTreeService,
  deleteCategoryService,
} = require("../services/category.service");

const createCategory = asyncHandler(async (req, res) => {
  const category = await createCategoryService(
    req.validatedData.body,
    req.user._id
  );
  return sendResponse(res, 201, category, "Category created successfully");
});

const getNavbarCategories = asyncHandler(async (req, res) => {
  const categories = await getNavbarCategoriesService();
  return sendResponse(
    res,
    200,
    categories,
    "Navbar categories fetched successfully"
  );
});

const getPublicCategories = asyncHandler(async (req, res) => {
  const categories = await getAllCategoriesTreeService({
    includeInactive: false,
  });
  return sendResponse(
    res,
    200,
    categories,
    "All active categories fetched successfully"
  );
});

const getAdminCategories = asyncHandler(async (req, res) => {
  const categories = await getAllCategoriesTreeService({
    includeInactive: true,
  });
  return sendResponse(res, 200, categories, "All categories fetched for admin");
});

const updateCategory = asyncHandler(async (req, res) => {
  const updated = await updateCategoryService(
    req.validatedData.params.id,
    req.validatedData.body,
    req.user._id
  );
  return sendResponse(res, 200, updated, "Category updated successfully");
});

const toggleCategoryStatus = asyncHandler(async (req, res) => {
  const updated = await toggleCategoryStatusService(
    req.validatedData.params.id,
    req.validatedData.body.isActive,
    req.user._id
  );
  const statusText = updated.isActive ? "activated" : "deactivated";
  return sendResponse(res, 200, updated, `Category ${statusText} successfully`);
});

const toggleSubCategoryStatus = asyncHandler(async (req, res) => {
  const updated = await toggleSubCategoryStatusService(
    req.validatedData.params.id,
    req.validatedData.params.subId,
    req.validatedData.body.isActive,
    req.user._id
  );
  const statusText = req.validatedData.body.isActive ? "activated" : "deactivated";
  return sendResponse(res, 200, updated, `Subcategory ${statusText} successfully`);
});

const reorderNavbarCategories = asyncHandler(async (req, res) => {
  const updatedNavbar = await reorderNavbarCategoriesService(
    req.validatedData.body.items,
    req.user._id
  );
  return sendResponse(
    res,
    200,
    updatedNavbar,
    "Navbar order updated successfully"
  );
});

const deleteCategory = asyncHandler(async (req, res) => {
  await deleteCategoryService(req.validatedData.params.id);
  return sendResponse(res, 200, null, "Category deleted successfully");
});

module.exports = {
  createCategory,
  getNavbarCategories,
  getPublicCategories,
  getAdminCategories,
  updateCategory,
  toggleCategoryStatus,
  toggleSubCategoryStatus,
  reorderNavbarCategories,
  deleteCategory,
};