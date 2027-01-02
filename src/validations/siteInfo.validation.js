const { z } = require("zod");

const optionalUrl = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^https?:\/\/.+/.test(val),
    "Must be a valid http/https URL"
  )
  .optional();

const updateSiteInfoSchema = z.object({
  body: z
    .object({
      email: z
        .string()
        .trim()
        .email("Invalid email address")
        .optional()
        .or(z.literal("")),
      phoneNumbers: z
        .array(
          z
            .string()
            .trim()
            .min(7, "Phone number is too short")
            .max(20, "Phone number is too long")
        )
        .max(2, "Maximum 2 phone numbers are allowed")
        .optional(),
      socialLinks: z
        .object({
          facebook: optionalUrl,
          instagram: optionalUrl,
          linkedin: optionalUrl,
          twitter: optionalUrl,
          youtube: optionalUrl,
          website: optionalUrl,
        })
        .optional(),
      footerDescription: z
        .string()
        .trim()
        .max(300, "Footer description cannot exceed 300 characters")
        .optional(),
      navbarCategoryLimit: z.coerce
        .number()
        .int("Must be a whole number")
        .min(0, "Minimum limit is 0")
        .max(20, "Maximum limit is 20")
        .optional(),
      footerCategoryLimit: z.coerce
        .number()
        .int("Must be a whole number")
        .min(0, "Minimum limit is 0")
        .max(20, "Maximum limit is 20")
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
});

module.exports = { updateSiteInfoSchema };