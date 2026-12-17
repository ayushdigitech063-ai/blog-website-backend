const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const { ROLE_COOKIE_MAP } = require("../constants/roles");
const {
  loginAdminService,
  loginAuthorService,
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

const extractRefreshTokenFromCookies = (cookies = {}) => {
  for (const roleKey of Object.keys(ROLE_COOKIE_MAP)) {
    const cookieName = ROLE_COOKIE_MAP[roleKey].refresh;
    if (cookies[cookieName]) {
      return cookies[cookieName];
    }
  }
  return null;
};

const setRoleAuthCookies = (res, role, accessToken, refreshToken) => {
  const cookieNames = ROLE_COOKIE_MAP[role];
  if (!cookieNames) return;

  const baseOptions = getBaseCookieOptions();
  res.cookie(cookieNames.access, accessToken, {
    ...baseOptions,
    maxAge: 15 * 60 * 1000,
  });
  res.cookie(cookieNames.refresh, refreshToken, {
    ...baseOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

const clearRoleAuthCookies = (res, role) => {
  const cookieNames = ROLE_COOKIE_MAP[role];
  if (!cookieNames) return;

  const baseOptions = getBaseCookieOptions();
  res.clearCookie(cookieNames.access, baseOptions);
  res.clearCookie(cookieNames.refresh, baseOptions);
};

const loginAdmin = asyncHandler(async (req, res) => {
  const { email, password, role } = req.validatedData.body;
  const { user, accessToken, refreshToken } = await loginAdminService({
    email,
    password,
    role,
  });

  setRoleAuthCookies(res, user.role, accessToken, refreshToken);

  return sendResponse(
    res,
    200,
    { user, accessToken, refreshToken },
    "Logged in successfully"
  );
});

const loginAuthor = asyncHandler(async (req, res) => {
  const { email, password, role } = req.validatedData.body;
  const { user, accessToken, refreshToken } = await loginAuthorService({
    email,
    password,
    role,
  });

  setRoleAuthCookies(res, user.role, accessToken, refreshToken);

  return sendResponse(
    res,
    200,
    { user, accessToken, refreshToken },
    "Author logged in successfully"
  );
});

const refreshToken = asyncHandler(async (req, res) => {
  const incomingToken =
    extractRefreshTokenFromCookies(req.cookies) ||
    req.validatedData?.body?.refreshToken;

  const {
    role,
    accessToken,
    refreshToken: newRefreshToken,
  } = await refreshAdminTokenService(incomingToken);

  setRoleAuthCookies(res, role, accessToken, newRefreshToken);

  return sendResponse(
    res,
    200,
    { accessToken, refreshToken: newRefreshToken },
    "Access token refreshed successfully"
  );
});

const getCurrentAdmin = asyncHandler(async (req, res) => {
  return sendResponse(res, 200, { user: req.user }, "Profile fetched successfully");
});

const logoutAdmin = asyncHandler(async (req, res) => {
  await logoutAdminService(req.user._id);
  clearRoleAuthCookies(res, req.user.role);

  return sendResponse(res, 200, null, "Logged out successfully");
});

module.exports = {
  loginAdmin,
  loginAuthor,
  refreshToken,
  getCurrentAdmin,
  logoutAdmin,
};