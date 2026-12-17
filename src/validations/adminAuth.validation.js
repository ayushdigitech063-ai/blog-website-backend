const { z } = require("zod");

const adminLoginSchema = z.object({
  body: z.object({
    email: z
      .string({ required_error: "Email is required" })
      .email("Please enter a valid email address")
      .trim()
      .toLowerCase(),
    password: z
      .string({ required_error: "Password is required" })
      .min(6, "Password must be at least 6 characters"),
  }),
});

const refreshTokenSchema = z.object({
  body: z
    .object({
      refreshToken: z.string().min(10, "Invalid refresh token format").optional(),
    })
    .optional(),
});

module.exports = {
  adminLoginSchema,
  refreshTokenSchema,
};