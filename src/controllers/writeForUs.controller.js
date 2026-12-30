const { asyncHandler } = require("../utils/asyncHandler");
const { sendResponse } = require("../utils/ApiResponse");
const {
  getPublicWriteForUsService,
  upsertSectionService,
  createKeywordService,
  listKeywordsAdminService,
  updateKeywordService,
  toggleKeywordStatusService,
  deleteKeywordService,
  addPhrasesToKeywordService,
  editPhraseInKeywordService,
  deletePhraseFromKeywordService,
} = require("../services/writeForUs.service");

const getPublicWriteForUs = asyncHandler(async (req, res) => {
  const data = await getPublicWriteForUsService();
  return sendResponse(res, 200, data, "Write for us data fetched successfully");
});

const upsertSection = asyncHandler(async (req, res) => {
  const data = await upsertSectionService(req.validatedData.body, req.user);
  return sendResponse(res, 200, data, "Section updated successfully");
});

const createKeyword = asyncHandler(async (req, res) => {
  const data = await createKeywordService(req.validatedData.body, req.user);
  return sendResponse(res, 201, data, "Keyword created successfully");
});

const listKeywordsAdmin = asyncHandler(async (req, res) => {
  const data = await listKeywordsAdminService();
  return sendResponse(res, 200, data, "Keywords fetched successfully");
});

const updateKeyword = asyncHandler(async (req, res) => {
  const data = await updateKeywordService(
    req.validatedData.params.id,
    req.validatedData.body,
    req.user
  );
  return sendResponse(res, 200, data, "Keyword updated successfully");
});

const toggleKeywordStatus = asyncHandler(async (req, res) => {
  const data = await toggleKeywordStatusService(
    req.validatedData.params.id,
    req.validatedData.body.isActive,
    req.user
  );
  const statusText = data.isActive ? "activated" : "deactivated";
  return sendResponse(res, 200, data, `Keyword ${statusText} successfully`);
});

const deleteKeyword = asyncHandler(async (req, res) => {
  await deleteKeywordService(req.validatedData.params.id);
  return sendResponse(res, 200, null, "Keyword deleted successfully");
});

const addPhrasesToKeyword = asyncHandler(async (req, res) => {
  const data = await addPhrasesToKeywordService(
    req.validatedData.params.id,
    req.validatedData.body.phrases,
    req.user
  );
  return sendResponse(res, 200, data, "Phrases added successfully");
});

const editPhraseInKeyword = asyncHandler(async (req, res) => {
  const data = await editPhraseInKeywordService(
    req.validatedData.params.id,
    req.validatedData.body.oldPhrase,
    req.validatedData.body.newPhrase,
    req.user
  );
  return sendResponse(res, 200, data, "Phrase updated successfully");
});

const deletePhraseFromKeyword = asyncHandler(async (req, res) => {
  const data = await deletePhraseFromKeywordService(
    req.validatedData.params.id,
    req.validatedData.body.phrase,
    req.user
  );
  return sendResponse(res, 200, data, "Phrase deleted successfully");
});

module.exports = {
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
};