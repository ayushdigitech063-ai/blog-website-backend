const { z } = require("zod");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const idParamSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid keyword ID"),
  }),
});

const updateSectionSchema = z.object({
  body: z
    .object({
      heading: z.string().trim().min(1, "Heading is required").optional(),
      subHeading: z.string().trim().optional(),
      description: z.string().trim().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
});

const createKeywordSchema = z.object({
  body: z.object({
    keyword: z.string().trim().min(1, "Keyword is required"),
    phrases: z.array(z.string().trim().min(1)).default([]),
    order: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  }),
});

const updateKeywordSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid keyword ID"),
  }),
  body: z
    .object({
      keyword: z.string().trim().min(1).optional(),
      phrases: z.array(z.string().trim().min(1)).optional(),
      order: z.number().int().min(0).optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
});

const toggleKeywordStatusSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid keyword ID"),
  }),
  body: z.object({
    isActive: z.boolean(),
  }),
});

const addPhrasesSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid keyword ID"),
  }),
  body: z.object({
    phrases: z
      .array(z.string().trim().min(1))
      .min(1, "At least one phrase is required"),
  }),
});

const editPhraseSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid keyword ID"),
  }),
  body: z.object({
    oldPhrase: z.string().trim().min(1, "oldPhrase is required"),
    newPhrase: z.string().trim().min(1, "newPhrase is required"),
  }),
});

const deletePhraseSchema = z.object({
  params: z.object({
    id: z.string().regex(objectIdRegex, "Invalid keyword ID"),
  }),
  body: z.object({
    phrase: z.string().trim().min(1, "phrase is required"),
  }),
});

module.exports = {
  idParamSchema,
  updateSectionSchema,
  createKeywordSchema,
  updateKeywordSchema,
  toggleKeywordStatusSchema,
  addPhrasesSchema,
  editPhraseSchema,
  deletePhraseSchema,
};