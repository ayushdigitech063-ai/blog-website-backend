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

const subCategoryCreateItemSchema = z.union([
  z
    .string()
    .min(2, "Subcategory name must be at least 2 characters")
    .max(60)
    .trim(),
  z.object({
    name: z
      .string()
      .min(2, "Subcategory name must be at least 2 characters")
      .max(60)
      .trim(),
    description: z.string().max(300).optional().default(""),
    seoMeta: seoMetaSchema.optional().default({}),
    isActive: z.boolean().optional().default(true),
  }),
]);

const subCategoryUpdateItemSchema = z.union([
  z
    .string()
    .min(2, "Subcategory name must be at least 2 characters")
    .max(60)
    .trim(),
  z.object({
    _id: z.string().regex(objectIdRegex, "Invalid subcategory ID").optional(),
    name: z
      .string()
      .min(2, "Subcategory name must be at least 2 characters")
      .max(60)
      .trim(),
    description: z.string().max(300).optional(),
    seoMeta: z
      .object({
        metaTitle: z.string().trim().max(70).optional(),
        metaDescription: z.string().trim().max(160).optional(),
      })
      .optional(),
    isActive: z.boolean().optional(),
  }),
]);

const createCategorySchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: "Category name is required" })
      .min(2, "Category name must be at least 2 characters")
      .max(60, "Category name cannot exceed 60 characters")
      .trim(),
    description: z.string().max(300).optional().default(""),
    subCategories: z.array(subCategoryCreateItemSchema).optional().default([]),
    showInNavbar: z.boolean().optional().default(false),
    navbarOrder: z
      .number()
      .int("Navbar order must be an integer")
      .min(1, "Navbar order must be at least 1")
      .max(20, "Navbar order cannot exceed 20")
      .nullable()
      .optional(),
    showInFooter: z.boolean().optional().default(false),
    footerOrder: z
      .number()
      .int("Footer order must be an integer")
      .min(1, "Footer order must be at least 1")
      .max(20, "Footer order cannot exceed 20")
      .nullable()
      .optional(),
    seoMeta: seoMetaSchema.optional().default({}),
  }),
});

const updateCategorySchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid category ID"),
  }),
  body: z
    .object({
      name: z.string().min(2).max(60).trim().optional(),
      slug: z
        .string()
        .trim()
        .min(1, "Slug cannot be empty")
        .max(120, "Slug cannot exceed 120 characters")
        .optional(),
      description: z.string().max(300).optional(),
      subCategories: z.array(subCategoryUpdateItemSchema).optional(),
      showInNavbar: z.boolean().optional(),
      navbarOrder: z
        .number()
        .int("Navbar order must be an integer")
        .min(1, "Navbar order must be at least 1")
        .max(20, "Navbar order cannot exceed 20")
        .nullable()
        .optional(),
      showInFooter: z.boolean().optional(),
      footerOrder: z
        .number()
        .int("Footer order must be an integer")
        .min(1, "Footer order must be at least 1")
        .max(20, "Footer order cannot exceed 20")
        .nullable()
        .optional(),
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

const toggleCategoryStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid category ID"),
  }),
  body: z.object({
    isActive: z.boolean({ required_error: "isActive must be true or false" }),
  }),
});

const reorderNavbarSchema = z.object({
  body: z.object({
    items: z
      .array(
        z.object({
          id: z.string().regex(objectIdRegex, "Invalid category ID"),
          navbarOrder: z.number().int().min(1).max(20),
        })
      )
      .min(1, "At least one category is required")
      .max(20, "Maximum 20 categories allowed in navbar")
      .superRefine((items, ctx) => {
        const orders = items.map((i) => i.navbarOrder);
        const ids = items.map((i) => i.id);
        if (new Set(orders).size !== orders.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Duplicate navbarOrder values are not allowed",
          });
        }
        if (new Set(ids).size !== ids.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Duplicate category IDs are not allowed",
          });
        }
      }),
  }),
});

const reorderFooterSchema = z.object({
  body: z.object({
    items: z
      .array(
        z.object({
          id: z.string().regex(objectIdRegex, "Invalid category ID"),
          footerOrder: z.number().int().min(1).max(20),
        })
      )
      .min(1, "At least one category is required")
      .max(20, "Maximum 20 categories allowed in footer")
      .superRefine((items, ctx) => {
        const orders = items.map((i) => i.footerOrder);
        const ids = items.map((i) => i.id);
        if (new Set(orders).size !== orders.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Duplicate footerOrder values are not allowed",
          });
        }
        if (new Set(ids).size !== ids.length) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Duplicate category IDs are not allowed",
          });
        }
      }),
  }),
});

const categoryIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid category ID"),
  }),
});

module.exports = {
  createCategorySchema,
  updateCategorySchema,
  toggleCategoryStatusSchema,
  reorderNavbarSchema,
  reorderFooterSchema,
  categoryIdParamSchema,
};