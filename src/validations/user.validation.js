const { z } = require("zod");
const { ROLES } = require("../constants/roles");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const phoneRegex = /^(?:\+91[\-\s]?)?[6-9]\d{9}$/;

const optionalUrlSchema = z
  .string()
  .trim()
  .url("Please enter a valid URL (starting with http:// or https://)")
  .optional()
  .or(z.literal(""));

const phoneSchema = z
  .string()
  .trim()
  .regex(phoneRegex, "Please enter a valid 10-digit Indian mobile number")
  .optional()
  .or(z.literal(""));

const socialLinksSchema = z.object({
  linkedin: optionalUrlSchema,
  twitter: optionalUrlSchema,
  facebook: optionalUrlSchema,
  youtube: optionalUrlSchema,
  instagram: optionalUrlSchema,
  website: optionalUrlSchema,
});

const creatableRoles = [ROLES.ADMIN, ROLES.SEO_MANAGER, ROLES.AUTHOR];

const createUserSchema = z.object({
  body: z.object({
    name: z
      .string({ error: "Name is required" })
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(80, "Name cannot exceed 80 characters"),
    email: z
      .string({ error: "Email is required" })
      .trim()
      .toLowerCase()
      .email("Please enter a valid email address"),
    phone: phoneSchema,
    password: z
      .string({ error: "Password is required" })
      .min(6, "Password must be at least 6 characters")
      .max(64, "Password cannot exceed 64 characters"),
    role: z.enum(creatableRoles, {
      error: "Role must be one of: admin, seo_manager, author",
    }),
    avatar: optionalUrlSchema,
    bio: z
      .string()
      .trim()
      .max(300, "Bio cannot exceed 300 characters")
      .optional()
      .default(""),
    socialLinks: socialLinksSchema.optional().default({}),
  }),
});

const updateUserSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid user ID"),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(80).optional(),
      phone: phoneSchema,
      password: z.string().min(6).max(64).optional(),
      role: z
        .enum(creatableRoles, {
          error: "Role must be one of: admin, seo_manager, author",
        })
        .optional(),
      avatar: optionalUrlSchema,
      bio: z.string().trim().max(300).optional(),
      isActive: z.boolean().optional(),
      socialLinks: socialLinksSchema.optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
});

const toggleUserStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid user ID"),
  }),
  body: z.object({
    isActive: z.boolean({ error: "isActive must be true or false" }),
  }),
});

const userIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid user ID"),
  }),
});

const listUsersQuerySchema = z.object({
  query: z.object({
    role: z.enum(Object.values(ROLES)).optional(),
    isActive: z.enum(["true", "false"]).optional(),
    includeDeleted: z.enum(["true", "false"]).optional(),
    search: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  }),
});

module.exports = {
  createUserSchema,
  updateUserSchema,
  toggleUserStatusSchema,
  userIdParamSchema,
  listUsersQuerySchema,
};