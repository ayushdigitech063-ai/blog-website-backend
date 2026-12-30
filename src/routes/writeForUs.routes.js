const express = require("express");
const { protectForRoles } = require("../middlewares/auth.middleware");
const { authorizeRoles } = require("../middlewares/rbac.middleware");
const { validate } = require("../middlewares/validate.middleware");
const { ROLES } = require("../constants/roles");
const {
  idParamSchema,
  updateSectionSchema,
  createKeywordSchema,
  updateKeywordSchema,
  toggleKeywordStatusSchema,
  addPhrasesSchema,
  editPhraseSchema,
  deletePhraseSchema,
} = require("../validations/writeForUs.validation");
const {
  getPublicWriteForUs,
  upsertSection,
  createKeyword,
  listKeywordsAdmin,
  updateKeyword,
  toggleKeywordStatus,
  deleteKeyword,
  addPhrasesToKeyword,
  editPhraseInKeyword,
  deletePhraseFromKeyword,
} = require("../controllers/writeForUs.controller");

const router = express.Router();

// Public
router.get("/public", getPublicWriteForUs);

// Admin / Super Admin / SEO Manager
router.use(
  protectForRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER),
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.SEO_MANAGER)
);

router.put("/admin/section", validate(updateSectionSchema), upsertSection);

router.get("/admin/keywords", listKeywordsAdmin);
router.post("/admin/keywords", validate(createKeywordSchema), createKeyword);
router.patch(
  "/admin/keywords/:id",
  validate(updateKeywordSchema),
  updateKeyword
);
router.patch(
  "/admin/keywords/:id/status",
  validate(toggleKeywordStatusSchema),
  toggleKeywordStatus
);
router.delete(
  "/admin/keywords/:id",
  validate(idParamSchema),
  deleteKeyword
);

// Individual phrase management inside a keyword
router.post(
  "/admin/keywords/:id/phrases",
  validate(addPhrasesSchema),
  addPhrasesToKeyword
);
router.patch(
  "/admin/keywords/:id/phrases",
  validate(editPhraseSchema),
  editPhraseInKeyword
);
router.delete(
  "/admin/keywords/:id/phrases",
  validate(deletePhraseSchema),
  deletePhraseFromKeyword
);

module.exports = router;