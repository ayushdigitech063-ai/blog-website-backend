const { WriteForUs } = require("../models/WriteForUs.model");
const { PageSeo } = require("../models/PageSeo.model");
const { createApiError } = require("../utils/ApiError");

const DEFAULT_SECTION = {
  heading: "Find Guest Blogging Opportunities (Advanced Google Search)",
  subHeading:
    "Google Advanced Search for finding guest blogging opportunities.",
  description: 'Keyword or Topic + "write for us" Examples mentioned below',
};

const buildUniquePhrases = (phrases = []) => {
  const seen = new Set();
  const result = [];
  for (const item of phrases) {
    const clean = String(item || "").trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }
  return result;
};

const sortByOrder = (keywords = []) =>
  [...keywords].sort((a, b) => {
    if ((a.order ?? 0) !== (b.order ?? 0)) {
      return (a.order ?? 0) - (b.order ?? 0);
    }
    return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
  });

const buildFlattenedQueries = (keywords = []) => {
  const queries = [];
  for (const doc of keywords) {
    for (const phrase of doc.phrases || []) {
      queries.push({
        keywordId: doc._id,
        keyword: doc.keyword,
        phrase,
        query: `${doc.keyword} + "${phrase}"`,
        googleUrl: `https://www.google.com/search?q=${encodeURIComponent(
          `${doc.keyword} "${phrase}"`
        )}`,
      });
    }
  }
  return queries;
};

const getOrCreateDoc = async () => {
  let doc = await WriteForUs.findOne({ key: "default" });
  if (!doc) {
    doc = await WriteForUs.create({
      key: "default",
      ...DEFAULT_SECTION,
      keywords: [],
    });
  }
  return doc;
};

// -------------------- PUBLIC --------------------

const getPublicWriteForUsService = async () => {
  const [doc, seoDoc] = await Promise.all([
    WriteForUs.findOne({ key: "default" }).lean(),
    PageSeo.findOne({ slug: "write-for-us" }).select("slug seoMeta").lean(),
  ]);

  const section = doc
    ? {
        heading: doc.heading,
        subHeading: doc.subHeading,
        description: doc.description,
      }
    : DEFAULT_SECTION;

  const activeKeywords = sortByOrder(
    (doc?.keywords || []).filter((k) => k.isActive)
  ).map(({ _id, keyword, phrases, order }) => ({
    _id,
    keyword,
    phrases,
    order,
  }));

  return {
    section,
    keywords: activeKeywords,
    queries: buildFlattenedQueries(activeKeywords),
    seoMeta: seoDoc?.seoMeta || null,
  };
};

// -------------------- SECTION SETTING --------------------

const upsertSectionService = async (payload, actor) => {
  const updated = await WriteForUs.findOneAndUpdate(
    { key: "default" },
    {
      $set: {
        ...payload,
        updatedBy: actor._id,
      },
    },
    { new: true, upsert: true, runValidators: true }
  )
    .select("heading subHeading description updatedAt")
    .lean();

  return updated;
};

// -------------------- KEYWORD CRUD --------------------

const createKeywordService = async (payload, actor) => {
  const doc = await getOrCreateDoc();
  const keywordName = payload.keyword.trim();

  const duplicate = doc.keywords.find(
    (k) => k.keyword.toLowerCase() === keywordName.toLowerCase()
  );
  if (duplicate) {
    throw createApiError(409, `Keyword '${keywordName}' already exists`);
  }

  const maxOrder = doc.keywords.reduce(
    (max, k) => Math.max(max, k.order ?? 0),
    0
  );
  const order = payload.order !== undefined ? payload.order : maxOrder + 1;

  doc.keywords.push({
    keyword: keywordName,
    phrases: buildUniquePhrases(payload.phrases),
    order,
    isActive: payload.isActive !== undefined ? payload.isActive : true,
    createdBy: actor._id,
    updatedBy: actor._id,
  });
  doc.updatedBy = actor._id;
  await doc.save();

  return doc.keywords[doc.keywords.length - 1].toObject();
};

const listKeywordsAdminService = async () => {
  const doc = await WriteForUs.findOne({ key: "default" }).lean();

  return {
    section: doc
      ? {
          heading: doc.heading,
          subHeading: doc.subHeading,
          description: doc.description,
        }
      : DEFAULT_SECTION,
    keywords: sortByOrder(doc?.keywords || []),
  };
};

const updateKeywordService = async (id, payload, actor) => {
  const doc = await WriteForUs.findOne({ key: "default" });
  const item = doc?.keywords.id(id);
  if (!item) {
    throw createApiError(404, "Keyword not found");
  }

  if (payload.keyword !== undefined) {
    const nextKeyword = payload.keyword.trim();
    const duplicate = doc.keywords.find(
      (k) =>
        String(k._id) !== String(id) &&
        k.keyword.toLowerCase() === nextKeyword.toLowerCase()
    );
    if (duplicate) {
      throw createApiError(409, `Keyword '${nextKeyword}' already exists`);
    }
    item.keyword = nextKeyword;
  }

  if (payload.phrases !== undefined) {
    item.phrases = buildUniquePhrases(payload.phrases);
  }
  if (payload.order !== undefined) item.order = payload.order;
  if (payload.isActive !== undefined) item.isActive = payload.isActive;

  item.updatedBy = actor._id;
  doc.updatedBy = actor._id;
  await doc.save();

  return item.toObject();
};

const toggleKeywordStatusService = async (id, isActive, actor) => {
  const doc = await WriteForUs.findOne({ key: "default" });
  const item = doc?.keywords.id(id);
  if (!item) {
    throw createApiError(404, "Keyword not found");
  }

  item.isActive = isActive;
  item.updatedBy = actor._id;
  doc.updatedBy = actor._id;
  await doc.save();

  return item.toObject();
};

const deleteKeywordService = async (id) => {
  const doc = await WriteForUs.findOne({ key: "default" });
  const item = doc?.keywords.id(id);
  if (!item) {
    throw createApiError(404, "Keyword not found");
  }

  item.deleteOne();
  await doc.save();
  return true;
};

// -------------------- INDIVIDUAL PHRASE ACTIONS --------------------

const addPhrasesToKeywordService = async (id, newPhrases, actor) => {
  const doc = await WriteForUs.findOne({ key: "default" });
  const item = doc?.keywords.id(id);
  if (!item) {
    throw createApiError(404, "Keyword not found");
  }

  item.phrases = buildUniquePhrases([...item.phrases, ...newPhrases]);
  item.updatedBy = actor._id;
  doc.updatedBy = actor._id;
  await doc.save();

  return item.toObject();
};

const editPhraseInKeywordService = async (id, oldPhrase, newPhrase, actor) => {
  const doc = await WriteForUs.findOne({ key: "default" });
  const item = doc?.keywords.id(id);
  if (!item) {
    throw createApiError(404, "Keyword not found");
  }

  const oldKey = oldPhrase.trim().toLowerCase();
  const nextClean = newPhrase.trim();
  const nextKey = nextClean.toLowerCase();

  const index = item.phrases.findIndex((p) => p.toLowerCase() === oldKey);
  if (index === -1) {
    throw createApiError(404, `Phrase '${oldPhrase}' not found in this keyword`);
  }

  const duplicateIndex = item.phrases.findIndex(
    (p, idx) => idx !== index && p.toLowerCase() === nextKey
  );
  if (duplicateIndex !== -1) {
    throw createApiError(
      409,
      `Phrase '${nextClean}' already exists in this keyword`
    );
  }

  item.phrases[index] = nextClean;
  item.updatedBy = actor._id;
  doc.updatedBy = actor._id;
  await doc.save();

  return item.toObject();
};

const deletePhraseFromKeywordService = async (id, phrase, actor) => {
  const doc = await WriteForUs.findOne({ key: "default" });
  const item = doc?.keywords.id(id);
  if (!item) {
    throw createApiError(404, "Keyword not found");
  }

  const targetKey = phrase.trim().toLowerCase();
  const nextPhrases = item.phrases.filter((p) => p.toLowerCase() !== targetKey);

  if (nextPhrases.length === item.phrases.length) {
    throw createApiError(404, `Phrase '${phrase}' not found in this keyword`);
  }

  item.phrases = nextPhrases;
  item.updatedBy = actor._id;
  doc.updatedBy = actor._id;
  await doc.save();

  return item.toObject();
};

module.exports = {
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
};