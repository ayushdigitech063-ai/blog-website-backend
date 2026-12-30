const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const {
  createPackageService,
  getPublicPackagesService,
  listAdminPackagesService,
  updatePackageService,
  togglePackageStatusService,
  deletePackageService,
  assignPackageToAuthorService,
  getAuthorQuotaService,
  getAuthorPackageHistoryService,
} = require("../services/package.service");

const createPackage = asyncHandler(async (req, res) => {
  const pkg = await createPackageService(req.validatedData.body, req.user);
  return sendResponse(res, 201, { package: pkg }, "Package created successfully");
});

const getPublicPackages = asyncHandler(async (req, res) => {
  const data = await getPublicPackagesService();
  return sendResponse(res, 200, data, "Packages fetched successfully");
});

const listAdminPackages = asyncHandler(async (req, res) => {
  const packages = await listAdminPackagesService();
  return sendResponse(res, 200, { packages }, "Packages fetched successfully");
});

const updatePackage = asyncHandler(async (req, res) => {
  const pkg = await updatePackageService(
    req.validatedData.params.id,
    req.validatedData.body,
    req.user
  );
  return sendResponse(res, 200, { package: pkg }, "Package updated successfully");
});

const togglePackageStatus = asyncHandler(async (req, res) => {
  const pkg = await togglePackageStatusService(
    req.validatedData.params.id,
    req.validatedData.body.isActive,
    req.user
  );
  return sendResponse(res, 200, { package: pkg }, "Package status updated");
});

const deletePackage = asyncHandler(async (req, res) => {
  await deletePackageService(req.validatedData.params.id);
  return sendResponse(res, 200, null, "Package deleted successfully");
});

const assignPackageToAuthor = asyncHandler(async (req, res) => {
  const data = await assignPackageToAuthorService(
    req.validatedData.body,
    req.user
  );
  return sendResponse(res, 200, data, "Package assigned to author successfully");
});

const getMyQuota = asyncHandler(async (req, res) => {
  const quota = await getAuthorQuotaService(req.user._id);
  return sendResponse(res, 200, quota, "Author quota fetched successfully");
});

const getAuthorPackageHistory = asyncHandler(async (req, res) => {
  const history = await getAuthorPackageHistoryService(
    req.validatedData.params.authorId
  );
  return sendResponse(
    res,
    200,
    { history },
    "Package history fetched successfully"
  );
});

module.exports = {
  createPackage,
  getPublicPackages,
  listAdminPackages,
  updatePackage,
  togglePackageStatus,
  deletePackage,
  assignPackageToAuthor,
  getMyQuota,
  getAuthorPackageHistory,
};