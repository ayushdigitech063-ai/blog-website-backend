const { z } = require("zod");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const subcategoryItemSchema = z.union([
  z.string().min(2, "Subcategory name must be at least 2 characters").max(60).trim(),
  z.object({
    name: z.string().min(2, "Subcategory name must be at least 2 characters").max(60).trim(),
    description: z.string().max(300).optional().default(""),
    icon: z.string().trim().optional().default(""),
  }),
]);

const createCategorySchema = z.object({
  body: z
    .object({
      name: z
        .string({ required_error: "Category name is required" })
        .min(2, "Category name must be at least 2 characters")
        .max(60, "Category name cannot exceed 60 characters")
        .trim(),
      description: z.string().max(300).optional().default(""),
      icon: z.string().trim().optional().default(""),
      parentCategory: z
        .string()
        .regex(objectIdRegex, "Invalid parent category ID")
        .nullable()
        .optional()
        .or(z.literal("")),
      subcategories: z.array(subcategoryItemSchema).optional().default([]),
      showInNavbar: z.boolean().optional().default(false),
      navbarOrder: z
        .number()
        .int("Navbar order must be an integer")
        .min(1, "Navbar order must be between 1 and 7")
        .max(7, "Navbar order cannot exceed 7")
        .nullable()
        .optional(),
      seoMeta: z
        .object({
          metaTitle: z.string().max(70).optional().default(""),
          metaDescription: z.string().max(160).optional().default(""),
        })
        .optional()
        .default({}),
    })
    .superRefine((data, ctx) => {
      if (data.parentCategory && data.showInNavbar) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["showInNavbar"],
          message: "Subcategories cannot be placed directly in the main navbar",
        });
      }
      if (data.parentCategory && data.subcategories && data.subcategories.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["subcategories"],
          message: "A subcategory cannot have nested subcategories",
        });
      }
    }),
});

const updateCategorySchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid category ID"),
  }),
  body: z
    .object({
      name: z.string().min(2).max(60).trim().optional(),
      description: z.string().max(300).optional(),
      icon: z.string().trim().optional(),
      showInNavbar: z.boolean().optional(),
      navbarOrder: z
        .number()
        .int("Navbar order must be an integer")
        .min(1, "Navbar order must be between 1 and 7")
        .max(7, "Navbar order cannot exceed 7")
        .nullable()
        .optional(),
      seoMeta: z
        .object({
          metaTitle: z.string().max(70).optional(),
          metaDescription: z.string().max(160).optional(),
        })
        .optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
});

const reorderNavbarSchema = z.object({
  body: z.object({
    items: z
      .array(
        z.object({
          id: z.string().regex(objectIdRegex, "Invalid category ID"),
          navbarOrder: z.number().int().min(1).max(7),
        })
      )
      .min(1, "At least one category is required")
      .max(7, "Maximum 7 categories allowed in navbar")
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

const categoryIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid category ID"),
  }),
});

module.exports = {
  createCategorySchema,
  updateCategorySchema,
  reorderNavbarSchema,
  categoryIdParamSchema,
};