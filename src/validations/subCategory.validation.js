const { z } = require("zod");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const seoMetaSchema = z.object({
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
});

const createSubCategorySchema = z.object({
  body: z.object({
    category: z.string().regex(objectIdRegex, "Invalid parent category ID"),
    name: z
      .string({ required_error: "Subcategory name is required" })
      .min(2, "Subcategory name must be at least 2 characters")
      .max(60, "Subcategory name cannot exceed 60 characters")
      .trim(),
    description: z.string().max(300).optional().default(""),
    seoMeta: seoMetaSchema.optional().default({}),
    isActive: z.boolean().optional().default(true),
  }),
});

const updateSubCategorySchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid subcategory ID"),
  }),
  body: z
    .object({
      category: z
        .string()
        .regex(objectIdRegex, "Invalid parent category ID")
        .optional(),
      name: z.string().min(2).max(60).trim().optional(),
      description: z.string().max(300).optional(),
      seoMeta: z
        .object({
          metaTitle: z.string().trim().max(70).optional(),
          metaDescription: z.string().trim().max(160).optional(),
        })
        .optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
});

const toggleSubCategoryStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid subcategory ID"),
  }),
  body: z.object({
    isActive: z.boolean({ required_error: "isActive must be true or false" }),
  }),
});

const subCategoryIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid subcategory ID"),
  }),
});

const emptyToUndefined = (val) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const listSubCategoriesQuerySchema = z.object({
  query: z.object({
    category: z.preprocess(emptyToUndefined, z.string().trim().optional()),
    isActive: z.preprocess(emptyToUndefined, z.enum(["true", "false"]).optional()),
  }),
});

module.exports = {
  createSubCategorySchema,
  updateSubCategorySchema,
  toggleSubCategoryStatusSchema,
  subCategoryIdParamSchema,
  listSubCategoriesQuerySchema,
};