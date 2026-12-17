const ROLES = {
  SUPER_ADMIN: "super_admin",
  ADMIN: "admin",
  SEO_MANAGER: "seo_manager",
  AUTHOR: "author",
};

const ROLE_COOKIE_MAP = {
  [ROLES.SUPER_ADMIN]: {
    access: "superAdminAccessToken",
    refresh: "superAdminRefreshToken",
  },
  [ROLES.ADMIN]: {
    access: "adminAccessToken",
    refresh: "adminRefreshToken",
  },
  [ROLES.SEO_MANAGER]: {
    access: "seoManagerAccessToken",
    refresh: "seoManagerRefreshToken",
  },
  [ROLES.AUTHOR]: {
    access: "authorAccessToken",
    refresh: "authorRefreshToken",
  },
};

module.exports = { ROLES, ROLE_COOKIE_MAP };