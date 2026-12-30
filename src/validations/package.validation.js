const { z } = require("zod");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const createPackageSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, "Package name is required").max(100),
      slug: z.string().trim().optional(),
      description: z.string().trim().min(5, "Description is required").max(500),
      planType: z.enum(["one_time", "subscription"]),
      price: z.coerce.number().min(0, "Price must be 0 or greater"),
      yearlyPrice: z.coerce.number().min(0).nullable().optional(),
      billingCycle: z.enum(["one_time", "monthly", "yearly"]).optional(),
      postLimit: z.coerce.number().int().min(1, "Post limit must be at least 1"),
      features: z.array(z.string().trim().min(1)).optional().default([]),
      badgeText: z.string().trim().max(40).optional().default(""),
      isPopular: z.boolean().optional().default(false),
      displayOrder: z.coerce.number().int().optional().default(0),
      isActive: z.boolean().optional().default(true),
    })
    .superRefine((data, ctx) => {
      if (
        data.planType === "one_time" &&
        data.billingCycle !== undefined &&
        data.billingCycle !== "one_time"
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["billingCycle"],
          message: "One-time packages must use 'one_time' billingCycle",
        });
      }
      if (data.planType === "subscription" && data.billingCycle === "one_time") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["billingCycle"],
          message: "Subscription packages must use 'monthly' or 'yearly' billingCycle",
        });
      }
    })
    .transform((data) => ({
      ...data,
      billingCycle:
        data.billingCycle ??
        (data.planType === "subscription" ? "monthly" : "one_time"),
      yearlyPrice: data.planType === "one_time" ? null : data.yearlyPrice ?? null,
    })),
});

const updatePackageSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid package ID"),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      slug: z.string().trim().optional(),
      description: z.string().trim().min(5).max(500).optional(),
      planType: z.enum(["one_time", "subscription"]).optional(),
      price: z.coerce.number().min(0).optional(),
      yearlyPrice: z.coerce.number().min(0).nullable().optional(),
      billingCycle: z.enum(["one_time", "monthly", "yearly"]).optional(),
      postLimit: z.coerce.number().int().min(1).optional(),
      features: z.array(z.string().trim().min(1)).optional(),
      badgeText: z.string().trim().max(40).optional(),
      isPopular: z.boolean().optional(),
      displayOrder: z.coerce.number().int().optional(),
      isActive: z.boolean().optional(),
    })
    .superRefine((data, ctx) => {
      if (Object.keys(data).length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "At least one field must be provided for update",
        });
      }
      if (
        data.planType === "one_time" &&
        data.billingCycle !== undefined &&
        data.billingCycle !== "one_time"
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["billingCycle"],
          message: "One-time packages must use 'one_time' billingCycle",
        });
      }
      if (data.planType === "subscription" && data.billingCycle === "one_time") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["billingCycle"],
          message: "Subscription packages must use 'monthly' or 'yearly' billingCycle",
        });
      }
    })
    .transform((data) =>
      data.planType === "one_time" ? { ...data, yearlyPrice: null } : data
    ),
});

const togglePackageStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid package ID"),
  }),
  body: z.object({
    isActive: z.boolean(),
  }),
});

const packageIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid package ID"),
  }),
});

const authorIdParamSchema = z.object({
  params: z.object({
    authorId: z.string().regex(objectIdRegex, "Invalid author ID"),
  }),
});

const assignPackageSchema = z.object({
  body: z.object({
    authorId: z.string().trim().regex(objectIdRegex, "Invalid author ID"),
    packageId: z.string().trim().regex(objectIdRegex, "Invalid package ID"),
    billingCycle: z.enum(["one_time", "monthly", "yearly"]).optional(),
    pricePaid: z.coerce.number().min(0).optional(),
    allowAddOn: z.boolean().optional().default(false),
    notes: z.string().trim().max(500).optional().default(""),
  }),
});

module.exports = {
  createPackageSchema,
  updatePackageSchema,
  togglePackageStatusSchema,
  packageIdParamSchema,
  authorIdParamSchema,
  assignPackageSchema,
};