const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const { createApiError } = require("../utils/ApiError");
const { ROLES, ROLE_COOKIE_MAP } = require("../constants/roles");
const {
  loginAdminService,
  loginAuthorService,
  refreshSuperAdminTokenService,
  refreshAdminOnlyTokenService,
  refreshSeoManagerTokenService,
  refreshAuthorTokenService,
  logoutAdminService,
} = require("../services/adminAuth.service");

const isProd = () => process.env.NODE_ENV === "production";

const getBaseCookieOptions = () => ({
  httpOnly: true,
  secure: isProd(),
  sameSite: isProd() ? "none" : "lax",
  path: "/",
});

// SIRF usi role ki refresh cookie uthao jiske route se request aayi hai
const extractRefreshTokenByRole = (cookies = {}, expectedRole) => {
  const cookieNames = ROLE_COOKIE_MAP[expectedRole];
  if (!cookieNames) return null;
  return cookies[cookieNames.refresh] || null;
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
    "Login successful"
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
    "Login successful"
  );
});

const createRefreshHandler = (expectedRole, refreshServiceFn) =>
  asyncHandler(async (req, res) => {
    const incomingToken =
      extractRefreshTokenByRole(req.cookies, expectedRole) ||
      req.validatedData?.body?.refreshToken;

    if (!incomingToken) {
      throw createApiError(401, "Session expired. Please log in again.");
    }

    const {
      role,
      accessToken,
      refreshToken: newRefreshToken,
    } = await refreshServiceFn(incomingToken);

    setRoleAuthCookies(res, role, accessToken, newRefreshToken);

    return sendResponse(
      res,
      200,
      { role, accessToken, refreshToken: newRefreshToken },
      "Access token refreshed successfully"
    );
  });

const refreshSuperAdminToken = createRefreshHandler(
  ROLES.SUPER_ADMIN,
  refreshSuperAdminTokenService
);

const refreshAdminOnlyToken = createRefreshHandler(
  ROLES.ADMIN,
  refreshAdminOnlyTokenService
);

const refreshSeoManagerToken = createRefreshHandler(
  ROLES.SEO_MANAGER,
  refreshSeoManagerTokenService
);

const refreshAuthorToken = createRefreshHandler(
  ROLES.AUTHOR,
  refreshAuthorTokenService
);

const getCurrentAdmin = asyncHandler(async (req, res) => {
  return sendResponse(
    res,
    200,
    { user: req.user },
    "Profile fetched successfully"
  );
});

const logoutAdmin = asyncHandler(async (req, res) => {
  await logoutAdminService(req.user._id);
  clearRoleAuthCookies(res, req.user.role);

  return sendResponse(res, 200, null, "Logged out successfully");
});

module.exports = {
  loginAdmin,
  loginAuthor,
  refreshSuperAdminToken,
  refreshAdminOnlyToken,
  refreshSeoManagerToken,
  refreshAuthorToken,
  getCurrentAdmin,
  logoutAdmin,
};