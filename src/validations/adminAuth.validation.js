const { z } = require("zod");
const { ROLES } = require("../constants/roles");

const adminLoginSchema = z.object({
  body: z.object({
    email: z
      .string({ error: "Email is required" })
      .trim()
      .toLowerCase()
      .email("Please enter a valid email address"),
    password: z
      .string({ error: "Password is required" })
      .min(6, "Password must be at least 6 characters"),
    role: z.enum([ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER], {
      error: "Invalid role",
    }),
  }),
});

const authorLoginSchema = z.object({
  body: z.object({
    email: z
      .string({ error: "Email is required" })
      .trim()
      .toLowerCase()
      .email("Please enter a valid email address"),
    password: z
      .string({ error: "Password is required" })
      .min(6, "Password must be at least 6 characters"),
    role: z.literal(ROLES.AUTHOR, {
      error: "Invalid role",
    }),
  }),
});

const refreshTokenSchema = z.object({
  body: z
    .object({
      refreshToken: z.string().min(10, "Invalid refresh token format").optional(),
    })
    .optional(),
});

module.exports = {
  adminLoginSchema,
  authorLoginSchema,
  refreshTokenSchema,
};