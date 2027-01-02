const { z } = require("zod");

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
      if (val.startsWith("/")) return true;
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

const upsertAboutUsSchema = z.object({
  body: z.object({
    badgeText: z.string().trim().max(60).optional(),
    title: z
      .string()
      .trim()
      .min(2, "Title must be at least 2 characters")
      .max(150, "Title cannot exceed 150 characters")
      .optional(),
    description: z.string().trim().max(1200).optional(),
    cta: z.preprocess(parseJsonIfString, ctaSchema.optional()),
    removeImage: z.preprocess((val) => {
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

module.exports = { upsertAboutUsSchema };