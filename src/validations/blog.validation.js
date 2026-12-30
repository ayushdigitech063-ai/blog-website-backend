const { z } = require("zod");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const categoryItemSchema = z.object({
  category: z.string().trim().regex(objectIdRegex, "Invalid category ID"),
  subcategories: z
    .array(z.string().trim().regex(objectIdRegex, "Invalid subcategory ID"))
    .optional()
    .default([]),
});

const faqItemSchema = z.object({
  question: z.string().trim().min(1, "FAQ question is required"),
  answer: z.string().trim().min(1, "FAQ answer is required"),
});

// multipart/form-data se aane wale JSON strings ko safely parse karne ke liye
const parseJsonField = (val) => {
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return val;
    }
  }
  return val;
};

// multipart/form-data se aane wale boolean strings ("true"/"false") ko safely parse karne ke liye
const parseBooleanField = (val) => {
  if (typeof val === "boolean") return val;
  if (typeof val === "string") {
    if (val.toLowerCase() === "true") return true;
    if (val.toLowerCase() === "false") return false;
  }
  return val;
};

// JSON array ya comma-separated string dono ko clean array mein convert karta hai
const parseKeywordsField = (val) => {
  if (Array.isArray(val)) {
    return val.map((k) => String(k).trim()).filter(Boolean);
  }
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) {
        return parsed.map((k) => String(k).trim()).filter(Boolean);
      }
    } catch {
      return val
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
    }
  }
  return [];
};

const optionalUrlSchema = z
  .string()
  .trim()
  .url("Must be a valid URL")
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

const guestSocialProfilesSchema = z.object({
  linkedin: optionalUrlSchema.default(""),
  twitter: optionalUrlSchema.default(""),
  instagram: optionalUrlSchema.default(""),
  facebook: optionalUrlSchema.default(""),
  website: optionalUrlSchema.default(""),
});

const submitGuestBlogSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, "Name is required"),
    email: z.string().trim().email("Valid email is required"),
    phone: z.string().trim().min(7, "Valid phone number is required"),
    title: z.string().trim().optional().default(""),
    categories: z.preprocess(
      parseJsonField,
      z.array(categoryItemSchema).min(1, "At least one category is required")
    ),
    shortDescription: z.string().trim().min(10, "Short description is required"),
    content: z.string().min(20, "Blog content is required"),
    metaTitle: z.string().trim().max(70).optional().default(""),
    focusKeyword: z.string().trim().optional().default(""),
    secondaryKeywords: z.preprocess(
      parseKeywordsField,
      z.array(z.string()).optional().default([])
    ),
    suggestedSlug: z.string().trim().optional().default(""),
    metaDescription: z.string().trim().max(160).optional().default(""),
    featuredImageUrl: optionalUrlSchema,
    featuredImageAlt: z.string().trim().optional().default(""),
    featuredImageSize: z.string().trim().optional().default("original"),
    faqs: z.preprocess(
      parseJsonField,
      z.array(faqItemSchema).optional().default([])
    ),
    agreedToTerms: z.preprocess(
      (v) => v === true || v === "true",
      z.literal(true, {
        errorMap: () => ({
          message: "You must agree to Terms & Conditions and Content Guidelines",
        }),
      })
    ),
  }),
});

const emptyToUndefined = (val) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const approveGuestBlogSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid enquiry ID"),
  }),
  body: z
    .object({
      title: z.string().trim().optional(),
      slug: z.string().trim().optional(),
      categories: z.preprocess(
        parseJsonField,
        z.array(categoryItemSchema).min(1).optional()
      ),
      shortDescription: z.string().trim().min(10).optional(),
      content: z.string().min(20).optional(),
      metaTitle: z.string().trim().max(70).optional(),
      focusKeyword: z.string().trim().optional(),
      secondaryKeywords: z.preprocess(
        parseKeywordsField,
        z.array(z.string()).optional()
      ),
      metaDescription: z.string().trim().max(160).optional(),
      featuredImageUrl: optionalUrlSchema,
      featuredImageAlt: z.string().trim().optional(),
      featuredImageSize: z.string().trim().optional(),
      faqs: z.preprocess(parseJsonField, z.array(faqItemSchema).optional()),
      authorType: z.enum(["guest", "user"]).optional(),
      authorId: z
        .string()
        .trim()
        .regex(objectIdRegex, "Invalid author ID")
        .nullable()
        .optional()
        .or(z.literal("")),
      showGuestAuthorDetails: z
        .preprocess(parseBooleanField, z.boolean())
        .optional()
        .default(false),
      showGuestEmail: z
        .preprocess(parseBooleanField, z.boolean())
        .optional()
        .default(false),
      showGuestPhone: z
        .preprocess(parseBooleanField, z.boolean())
        .optional()
        .default(false),
      guestAuthorName: z.string().trim().max(80).optional().default(""),
      guestSocialProfiles: z.preprocess(
        parseJsonField,
        guestSocialProfilesSchema.optional()
      ),
      status: z.enum(["draft", "published"]).optional().default("published"),
    })
    .optional(),
});

const rejectGuestBlogSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid enquiry ID"),
  }),
  body: z
    .object({
      rejectionReason: z.string().trim().max(500).optional().default(""),
    })
    .optional(),
});

const createBlogSchema = z.object({
  body: z.object({
    title: z.string().trim().min(3, "Blog title is required"),
    slug: z.string().trim().optional().default(""),
    categories: z.preprocess(
      parseJsonField,
      z.array(categoryItemSchema).min(1, "At least one category is required")
    ),
    shortDescription: z.string().trim().min(10, "Short description is required"),
    content: z.string().min(20, "Blog content is required"),
    metaTitle: z.string().trim().max(70).optional().default(""),
    focusKeyword: z.string().trim().optional().default(""),
    secondaryKeywords: z.preprocess(
      parseKeywordsField,
      z.array(z.string()).optional().default([])
    ),
    metaDescription: z.string().trim().max(160).optional().default(""),
    featuredImageUrl: optionalUrlSchema,
    featuredImageAlt: z.string().trim().optional().default(""),
    featuredImageSize: z.string().trim().optional().default("original"),
    faqs: z.preprocess(
      parseJsonField,
      z.array(faqItemSchema).optional().default([])
    ),
    authorType: z.enum(["user", "guest"]).optional().default("user"),
    authorId: z.string().trim().optional(),
    status: z.enum(["draft", "published"]).optional().default("draft"),
  }),
});

const updateBlogSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid blog ID"),
  }),
  body: z.object({
    title: z.string().trim().min(3).optional(),
    slug: z.string().trim().optional(),
    categories: z.preprocess(
      parseJsonField,
      z.array(categoryItemSchema).min(1).optional()
    ),
    shortDescription: z.string().trim().min(10).optional(),
    content: z.string().min(20).optional(),
    metaTitle: z.string().trim().max(70).optional(),
    focusKeyword: z.string().trim().optional(),
    secondaryKeywords: z.preprocess(
      parseKeywordsField,
      z.array(z.string()).optional()
    ),
    metaDescription: z.string().trim().max(160).optional(),
    featuredImageUrl: optionalUrlSchema,
    featuredImageAlt: z.string().trim().optional(),
    featuredImageSize: z.string().trim().optional(),
    faqs: z.preprocess(parseJsonField, z.array(faqItemSchema).optional()),
    authorType: z.enum(["user", "guest"]).optional(),
    authorId: z.string().trim().optional(),
    status: z.enum(["draft", "published"]).optional(),
  }),
});

const blogIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid blog ID"),
  }),
});

const blogIdOrSlugParamSchema = z.object({
  params: z.object({
    idOrSlug: z.string().trim().min(1, "Blog ID or slug is required"),
  }),
});

const listBlogsQuerySchema = z.object({
  query: z.object({
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).optional().default(1)),
    limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).optional().default(20)),
    status: z.preprocess(emptyToUndefined, z.enum(["draft", "published"]).optional()),
    category: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    subcategory: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    authorId: z.preprocess(
      emptyToUndefined,
      z.string().trim().regex(objectIdRegex, "Invalid author ID").optional()
    ),
    search: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  }),
});

const latestBlogsQuerySchema = z.object({
  query: z.object({
    limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(20).optional().default(6)),
    excludeSlug: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    category: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  }),
});

const guestBlogIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid enquiry ID"),
  }),
});

const listGuestBlogsQuerySchema = z.object({
  query: z.object({
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).optional().default(1)),
    limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).optional().default(20)),
    status: z.preprocess(emptyToUndefined, z.enum(["pending", "approved", "rejected"]).optional()),
    category: z.preprocess(
      emptyToUndefined,
      z.string().trim().regex(objectIdRegex, "Invalid category ID").optional()
    ),
    subcategory: z.preprocess(
      emptyToUndefined,
      z.string().trim().regex(objectIdRegex, "Invalid subcategory ID").optional()
    ),
    search: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  }),
});

module.exports = {
  submitGuestBlogSchema,
  approveGuestBlogSchema,
  rejectGuestBlogSchema,
  createBlogSchema,
  updateBlogSchema,
  blogIdParamSchema,
  blogIdOrSlugParamSchema,
  listBlogsQuerySchema,
  latestBlogsQuerySchema,
  guestBlogIdParamSchema,
  listGuestBlogsQuerySchema,
};