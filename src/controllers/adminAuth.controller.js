const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const {
  loginAdminService,
  refreshAdminTokenService,
  logoutAdminService,
} = require("../services/adminAuth.service");

const isProd = () => process.env.NODE_ENV === "production";

const getBaseCookieOptions = () => ({
  httpOnly: true,
  secure: isProd(),
  sameSite: isProd() ? "none" : "lax",
  path: "/",
});

const loginAdmin = asyncHandler(async (req, res) => {
  const { email, password } = req.validatedData.body;
  const { user, accessToken, refreshToken } = await loginAdminService({ email, password });

  const baseOptions = getBaseCookieOptions();

  res.cookie("accessToken", accessToken, { ...baseOptions, maxAge: 15 * 60 * 1000 });
  res.cookie("refreshToken", refreshToken, { ...baseOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });

  return sendResponse(
    res,
    200,
    { user, accessToken, refreshToken },
    "Admin logged in successfully"
  );
});

const refreshToken = asyncHandler(async (req, res) => {
  const incomingToken =
    req.cookies?.refreshToken || req.validatedData?.body?.refreshToken;

  const { accessToken, refreshToken: newRefreshToken } = await refreshAdminTokenService(
    incomingToken
  );

  const baseOptions = getBaseCookieOptions();

  res.cookie("accessToken", accessToken, { ...baseOptions, maxAge: 15 * 60 * 1000 });
  res.cookie("refreshToken", newRefreshToken, { ...baseOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });

  return sendResponse(
    res,
    200,
    { accessToken, refreshToken: newRefreshToken },
    "Access token refreshed successfully"
  );
});

const getCurrentAdmin = asyncHandler(async (req, res) => {
  return sendResponse(res, 200, { user: req.user }, "Admin profile fetched");
});

const logoutAdmin = asyncHandler(async (req, res) => {
  await logoutAdminService(req.user._id);

  const baseOptions = getBaseCookieOptions();
  res.clearCookie("accessToken", baseOptions);
  res.clearCookie("refreshToken", baseOptions);

  return sendResponse(res, 200, null, "Logged out successfully");
});

module.exports = {
  loginAdmin,
  refreshToken,
  getCurrentAdmin,
  logoutAdmin,
};