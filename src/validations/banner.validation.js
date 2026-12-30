const { z } = require("zod");
const { BANNER_PAGES } = require("../models/Banner.model");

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

const safeCtaLinkSchema = z
  .string()
  .trim()
  .max(300)
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith("/")) return true; // allow internal routes like /blogs
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Link must be a relative path (/...) or start with http:// or https://" }
  )
  .optional()
  .or(z.literal(""));

const ctaSchema = z.object({
  label: z.string().trim().max(40).optional().or(z.literal("")),
  link: safeCtaLinkSchema,
});

const statSchema = z.object({
  value: z.string().trim().min(1, "Stat value is required").max(30),
  label: z.string().trim().min(1, "Stat label is required").max(50),
});

const bannerPageParamSchema = z.object({
  params: z.object({
    page: z.enum(BANNER_PAGES, {
      error: `Page must be one of: ${BANNER_PAGES.join(", ")}`,
    }),
  }),
});

const upsertBannerSchema = z.object({
  params: z.object({
    page: z.enum(BANNER_PAGES, {
      error: `Page must be one of: ${BANNER_PAGES.join(", ")}`,
    }),
  }),
  body: z.object({
    badgeText: z.string().trim().max(60).optional(),
    title: z
      .string()
      .trim()
      .min(2, "Title must be at least 2 characters")
      .max(120, "Title cannot exceed 120 characters")
      .optional(),
    highlightText: z.string().trim().max(80).optional(),
    subtitle: z.string().trim().max(300).optional(),
    primaryCta: z.preprocess(parseJsonIfString, ctaSchema.optional()),
    secondaryCta: z.preprocess(parseJsonIfString, ctaSchema.optional()),
    stats: z.preprocess(parseJsonIfString, z.array(statSchema).max(5).optional()),
    removeBackgroundImage: z.preprocess((val) => {
      if (val === "true") return true;
      if (val === "false") return false;
      return val;
    }, z.boolean().optional()),
    isActive: z.preprocess((val) => {
      if (val === "true") return true;
      if (val === "false") return false;
      return val;
    }, z.boolean().optional()),
  }),
});

module.exports = { bannerPageParamSchema, upsertBannerSchema };