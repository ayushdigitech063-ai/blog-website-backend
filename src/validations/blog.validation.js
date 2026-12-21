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
    featuredImageUrl: z.string().trim().url().optional().or(z.literal("")),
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

const approveGuestBlogSchema = z.object({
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
      featuredImageUrl: z.string().trim().url().optional().or(z.literal("")),
      featuredImageAlt: z.string().trim().optional(),
      featuredImageSize: z.string().trim().optional(),
      faqs: z.preprocess(parseJsonField, z.array(faqItemSchema).optional()),
      authorType: z.enum(["guest", "user"]).optional(),
      authorId: z.string().trim().optional(),
      status: z.enum(["draft", "published"]).optional().default("published"),
    })
    .optional(),
});

const rejectGuestBlogSchema = z.object({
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
    featuredImageUrl: z.string().trim().url().optional().or(z.literal("")),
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
    featuredImageUrl: z.string().trim().url().optional().or(z.literal("")),
    featuredImageAlt: z.string().trim().optional(),
    featuredImageSize: z.string().trim().optional(),
    faqs: z.preprocess(parseJsonField, z.array(faqItemSchema).optional()),
    authorType: z.enum(["user", "guest"]).optional(),
    authorId: z.string().trim().optional(),
    status: z.enum(["draft", "published"]).optional(),
  }),
});

module.exports = {
  submitGuestBlogSchema,
  approveGuestBlogSchema,
  rejectGuestBlogSchema,
  createBlogSchema,
  updateBlogSchema,
};