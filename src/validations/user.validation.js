const { z } = require("zod");
const { ROLES } = require("../constants/roles");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const phoneRegex = /^(?:\+91[\-\s]?)?[6-9]\d{9}$/;

const parseJsonIfString = (val) => {
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  return val;
};

const optionalUrlSchema = z
  .string()
  .trim()
  .url("Please enter a valid URL (starting with http:// or https://)")
  .refine(
    (val) => {
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "URL must start with http:// or https://" }
  )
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

const freelancerProfilesSchema = z.object({
  upwork: optionalUrlSchema,
  fiverr: optionalUrlSchema,
  freelancer: optionalUrlSchema,
});

const companyDetailsSchema = z.object({
  companyName: z.string().trim().max(120).optional().or(z.literal("")),
  websiteUrl: optionalUrlSchema,
  position: z.string().trim().max(80).optional().or(z.literal("")),
});

// Internal staff creation only (Authors use /authors/create or AuthorEnquiry)
const creatableRoles = [ROLES.ADMIN, ROLES.SEO_MANAGER];

const createUserSchema = z.object({
  body: z.object({
    name: z
      .string({ error: "Name is required" })
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(80, "Name cannot exceed 80 characters"),
    slug: z.string().trim().max(100).optional().or(z.literal("")),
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
      error: "Role must be one of: admin, seo_manager (use /authors/create for authors)",
    }),
    avatar: optionalUrlSchema,
    bio: z
      .string()
      .trim()
      .max(300, "Bio cannot exceed 300 characters")
      .optional()
      .default(""),
    socialLinks: z.preprocess(
      parseJsonIfString,
      socialLinksSchema.optional().default({})
    ),
  }),
});

const createAuthorSchema = z.object({
  body: z
    .object({
      name: z
        .string({ error: "Name is required" })
        .trim()
        .min(2, "Name must be at least 2 characters")
        .max(80, "Name cannot exceed 80 characters"),
        slug: z.string().trim().max(100).optional().or(z.literal("")),
      email: z
        .string({ error: "Email is required" })
        .trim()
        .toLowerCase()
        .email("Please enter a valid email address"),
      phone: phoneSchema,
      password: z
        .string({ error: "Password is required" })
        .min(8, "Password must be at least 8 characters")
        .max(64, "Password cannot exceed 64 characters"),
      userType: z.enum(["individual", "freelancer", "company"], {
        error: "userType must be one of: individual, freelancer, company",
      }),
      avatar: optionalUrlSchema,
      bio: z
        .string()
        .trim()
        .max(1000, "Bio cannot exceed 1000 characters")
        .optional()
        .default(""),
      socialLinks: z.preprocess(
        parseJsonIfString,
        socialLinksSchema.default({})
      ),
      freelancerProfiles: z.preprocess(
        parseJsonIfString,
        freelancerProfilesSchema.optional().default({})
      ),
      companyDetails: z.preprocess(
        parseJsonIfString,
        companyDetailsSchema.optional().default({})
      ),
    })
    .superRefine((data, ctx) => {
      const filledSocialLinks = Object.values(data.socialLinks || {}).filter(
        (url) => typeof url === "string" && url.trim() !== ""
      );
      if (filledSocialLinks.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["socialLinks"],
          message: "Please provide at least 2 social profile URLs",
        });
      }

      if (data.userType === "freelancer") {
        const filledFreelancerUrls = Object.values(
          data.freelancerProfiles || {}
        ).filter((url) => typeof url === "string" && url.trim() !== "");

        if (filledFreelancerUrls.length < 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["freelancerProfiles"],
            message:
              "Freelancers must provide at least 1 profile URL (upwork, fiverr, or freelancer)",
          });
        }
      }

      if (data.userType === "company") {
        if (!data.companyDetails?.companyName) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["companyDetails", "companyName"],
            message: "Company name is required",
          });
        }
        if (!data.companyDetails?.websiteUrl) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["companyDetails", "websiteUrl"],
            message: "Company website URL is required",
          });
        }
        if (!data.companyDetails?.position) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["companyDetails", "position"],
            message: "Position at company is required",
          });
        }
      }
    }),
});

const updateAuthorSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid author ID"),
  }),
  body: z.object({
    name: z.string().trim().min(2).max(80).optional(),
    slug: z.string().trim().max(100).optional().or(z.literal("")),
    phone: phoneSchema,
    password: z.string().min(8).max(64).optional(),
    userType: z.enum(["individual", "freelancer", "company"]).optional(),
    avatar: optionalUrlSchema,
    bio: z.string().trim().max(1000).optional(),
    isActive: z.preprocess((val) => {
      if (val === "true") return true;
      if (val === "false") return false;
      return val;
    }, z.boolean().optional()),
    socialLinks: z.preprocess(
      parseJsonIfString,
      socialLinksSchema.optional()
    ),
    freelancerProfiles: z.preprocess(
      parseJsonIfString,
      freelancerProfilesSchema.optional()
    ),
    companyDetails: z.preprocess(
      parseJsonIfString,
      companyDetailsSchema.optional()
    ),
  }),
});

const updateUserSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid user ID"),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(80).optional(),
      slug: z.string().trim().max(100).optional().or(z.literal("")),
      phone: phoneSchema,
      password: z.string().min(6).max(64).optional(),
      role: z
        .enum(creatableRoles, {
          error: "Role must be one of: admin, seo_manager",
        })
        .optional(),
      avatar: optionalUrlSchema,
      bio: z.string().trim().max(300).optional(),
      isActive: z.boolean().optional(),
      socialLinks: z.preprocess(
        parseJsonIfString,
        socialLinksSchema.optional()
      ),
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

const listAuthorsQuerySchema = z.object({
  query: z.object({
    userType: z.enum(["individual", "freelancer", "company"]).optional(),
    isActive: z.enum(["true", "false"]).optional(),
    includeDeleted: z.enum(["true", "false"]).optional(),
    search: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  }),
});

const emptyToUndefined = (val) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const publicAuthorSlugParamSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1, "Author slug is required").max(120),
  }),
});

const publicAuthorBlogsQuerySchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1, "Author slug is required").max(120),
  }),
  query: z.object({
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).optional().default(1)),
    limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(50).optional().default(12)),
  }),
});

module.exports = {
  createUserSchema,
  createAuthorSchema,
  updateAuthorSchema,
  updateUserSchema,
  toggleUserStatusSchema,
  userIdParamSchema,
  listUsersQuerySchema,
  listAuthorsQuerySchema,
  publicAuthorSlugParamSchema,
  publicAuthorBlogsQuerySchema,
};