const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const {
  createSubCategoryService,
  listSubCategoriesService,
  updateSubCategoryService,
  toggleSubCategoryStatusService,
  deleteSubCategoryService,
} = require("../services/subCategory.service");

const createSubCategory = asyncHandler(async (req, res) => {
  const subCategory = await createSubCategoryService(
    req.validatedData.body,
    req.user._id
  );
  return sendResponse(
    res,
    201,
    subCategory,
    "Subcategory created successfully"
  );
});

const getPublicSubCategories = asyncHandler(async (req, res) => {
  const subCategories = await listSubCategoriesService(
    req.validatedData.query,
    {
      includeInactive: false,
    }
  );
  return sendResponse(
    res,
    200,
    subCategories,
    "Active subcategories fetched successfully"
  );
});

const getAdminSubCategories = asyncHandler(async (req, res) => {
  const subCategories = await listSubCategoriesService(
    req.validatedData.query,
    {
      includeInactive: true,
    }
  );
  return sendResponse(
    res,
    200,
    subCategories,
    "All subcategories fetched for admin"
  );
});

const updateSubCategory = asyncHandler(async (req, res) => {
  const updated = await updateSubCategoryService(
    req.validatedData.params.id,
    req.validatedData.body,
    req.user._id
  );
  return sendResponse(res, 200, updated, "Subcategory updated successfully");
});

const toggleSubCategoryStatus = asyncHandler(async (req, res) => {
  const updated = await toggleSubCategoryStatusService(
    req.validatedData.params.id,
    req.validatedData.body.isActive,
    req.user._id
  );
  const statusText = updated.isActive ? "activated" : "deactivated";
  return sendResponse(
    res,
    200,
    updated,
    `Subcategory ${statusText} successfully`
  );
});

const deleteSubCategory = asyncHandler(async (req, res) => {
  await deleteSubCategoryService(req.validatedData.params.id);
  return sendResponse(res, 200, null, "Subcategory deleted successfully");
});

module.exports = {
  createSubCategory,
  getPublicSubCategories,
  getAdminSubCategories,
  updateSubCategory,
  toggleSubCategoryStatus,
  deleteSubCategory,
};