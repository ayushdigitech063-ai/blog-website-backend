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

const optionalUrl = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^https?:\/\/.+/.test(val),
    "Must be a valid http/https URL"
  )
  .optional()
  .default("");

const socialLinksSchema = z.preprocess(
  parseJsonIfString,
  z
    .object({
      linkedin: optionalUrl,
      twitter: optionalUrl,
      facebook: optionalUrl,
      youtube: optionalUrl,
      instagram: optionalUrl,
      website: optionalUrl,
    })
    .default({})
);

const freelancerProfilesSchema = z.preprocess(
  parseJsonIfString,
  z
    .object({
      upwork: optionalUrl,
      fiverr: optionalUrl,
      freelancer: optionalUrl,
    })
    .optional()
    .default({})
);

const companyDetailsSchema = z.preprocess(
  parseJsonIfString,
  z
    .object({
      companyName: z.string().trim().optional().default(""),
      websiteUrl: optionalUrl,
      position: z.string().trim().optional().default(""),
    })
    .optional()
    .default({})
);

const submitAuthorEnquirySchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2, "Name is required"),
      email: z.string().trim().email("Valid email is required"),
      phone: z.string().trim().min(7, "Valid phone number is required").max(20),
      userType: z.enum(["individual", "freelancer", "company"]),
      bio: z.string().trim().max(1000).optional().default(""),
      avatarUrl: optionalUrl,
      socialLinks: socialLinksSchema,
      freelancerProfiles: freelancerProfilesSchema,
      companyDetails: companyDetailsSchema,
    })
    .superRefine((data, ctx) => {
      // 1. Minimum 2 valid social links for ALL user types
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

      // 2. Freelancer conditional validation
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

      // 3. Company conditional validation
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

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const emptyToUndefined = (val) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const approveAuthorEnquirySchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid enquiry ID"),
  }),
  body: z.object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(64, "Password is too long"),
  }),
});

const rejectAuthorEnquirySchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid enquiry ID"),
  }),
  body: z.object({
    rejectionReason: z
      .string()
      .trim()
      .min(5, "Rejection reason is required (min 5 characters)"),
  }),
});

const authorEnquiryIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid enquiry ID"),
  }),
});

const listAuthorEnquiriesQuerySchema = z.object({
  query: z.object({
    page: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).optional().default(1)),
    limit: z.preprocess(emptyToUndefined, z.coerce.number().int().min(1).max(100).optional().default(20)),
    status: z.preprocess(emptyToUndefined, z.enum(["pending", "approved", "rejected"]).optional()),
    userType: z.preprocess(emptyToUndefined, z.enum(["individual", "freelancer", "company"]).optional()),
    search: z.preprocess(emptyToUndefined, z.string().trim().optional()),
  }),
});

module.exports = {
  submitAuthorEnquirySchema,
  approveAuthorEnquirySchema,
  rejectAuthorEnquirySchema,
  authorEnquiryIdParamSchema,
  listAuthorEnquiriesQuerySchema,
};