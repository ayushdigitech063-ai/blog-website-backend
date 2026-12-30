const { z } = require("zod");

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

const pageSlugParamSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1, "Page slug is required").max(120),
  }),
});

const upsertPageSeoSchema = z.object({
  params: z.object({
    slug: z.string().trim().min(1, "Page slug is required").max(120),
  }),
  body: z.object({
    pageName: z.string().trim().min(2, "Page name is required").max(100),
    seoMeta: z.object({
      metaTitle: z
        .string()
        .trim()
        .max(70, "Meta title cannot exceed 70 characters")
        .optional()
        .default(""),
      metaDescription: z
        .string()
        .trim()
        .max(160, "Meta description cannot exceed 160 characters")
        .optional()
        .default(""),
      focusKeyword: z.string().trim().optional().default(""),
      secondaryKeywords: z.preprocess(
        parseKeywordsField,
        z.array(z.string()).optional().default([])
      ),
    }),
  }),
});

module.exports = {
  pageSlugParamSchema,
  upsertPageSeoSchema,
};