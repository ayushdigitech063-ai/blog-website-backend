const { Package } = require("../models/Package.model");
const { AuthorPackageHistory } = require("../models/AuthorPackageHistory.model");
const { User } = require("../models/User.model");
const { PageSeo } = require("../models/PageSeo.model");
const { ROLES } = require("../constants/roles");
const { createApiError } = require("../utils/ApiError");
const { generateUniqueSlug } = require("../utils/slugify");

// Auto-expire overdue subscription buckets and zero their remaining credits
const syncExpiredBucketsForAuthor = async (authorId) => {
  const now = new Date();
  await AuthorPackageHistory.updateMany(
    {
      author: authorId,
      planType: "subscription",
      status: "active",
      endDate: { $lte: now },
    },
    {
      $set: {
        status: "expired",
        remainingCredits: 0,
      },
    }
  );
};

// --- Package CRUD ---
const createPackageService = async (payload, adminUser) => {
  const slug = await generateUniqueSlug(Package, payload.slug || payload.name);

  return Package.create({
    ...payload,
    slug,
    createdBy: adminUser._id,
    updatedBy: adminUser._id,
  });
};

const getPublicPackagesService = async () => {
  const [packages, pageSeo] = await Promise.all([
    Package.find({ isActive: true })
      .sort({ displayOrder: 1, createdAt: 1 })
      .select("-createdBy -updatedBy -__v")
      .lean(),
    PageSeo.findOne({ slug: "offers" }).select("slug seoMeta").lean(),
  ]);

  return {
    seoMeta: pageSeo?.seoMeta || null,
    packages,
  };
};

const listAdminPackagesService = async () => {
  return Package.find().sort({ displayOrder: 1, createdAt: -1 }).lean();
};

const updatePackageService = async (id, payload, adminUser) => {
  const pkg = await Package.findById(id);
  if (!pkg) {
    throw createApiError(404, "Package not found");
  }

  const nextPlanType = payload.planType ?? pkg.planType;
  const nextBillingCycle = payload.billingCycle ?? pkg.billingCycle;

  if (nextPlanType === "one_time" && nextBillingCycle !== "one_time") {
    throw createApiError(
      400,
      "One-time packages must use 'one_time' billingCycle"
    );
  }
  if (nextPlanType === "subscription" && nextBillingCycle === "one_time") {
    throw createApiError(
      400,
      "Subscription packages must use 'monthly' or 'yearly' billingCycle"
    );
  }

  if (nextPlanType === "one_time") {
    payload.yearlyPrice = null;
  }

  if (payload.slug) {
    payload.slug = await generateUniqueSlug(Package, payload.slug, pkg._id);
  }

  Object.assign(pkg, payload);
  pkg.updatedBy = adminUser._id;
  await pkg.save();

  return pkg;
};

const togglePackageStatusService = async (id, isActive, adminUser) => {
  const pkg = await Package.findByIdAndUpdate(
    id,
    { $set: { isActive, updatedBy: adminUser._id } },
    { new: true }
  );

  if (!pkg) {
    throw createApiError(404, "Package not found");
  }

  return pkg;
};

const deletePackageService = async (id) => {
  const pkg = await Package.findById(id);
  if (!pkg) {
    throw createApiError(404, "Package not found");
  }

  const isReferenced = await AuthorPackageHistory.exists({ package: id });
  if (isReferenced) {
    throw createApiError(
      409,
      "Cannot delete package because it is referenced in author purchase history. Deactivate it instead."
    );
  }

  await pkg.deleteOne();
  return pkg;
};

// --- Author Quota Summary ---
const getAuthorQuotaService = async (authorId) => {
  await syncExpiredBucketsForAuthor(authorId);

  const activeBuckets = await AuthorPackageHistory.find({
    author: authorId,
    status: "active",
    remainingCredits: { $gt: 0 },
  })
    .sort({ planType: 1, endDate: 1, createdAt: 1 })
    .lean();

  const oneTimeCredits = activeBuckets
    .filter((b) => b.planType === "one_time")
    .reduce((sum, b) => sum + b.remainingCredits, 0);

  const subscriptionCredits = activeBuckets
    .filter((b) => b.planType === "subscription")
    .reduce((sum, b) => sum + b.remainingCredits, 0);

  const availablePostCredits = oneTimeCredits + subscriptionCredits;

  return {
    availablePostCredits,
    oneTimeCredits,
    subscriptionCredits,
    canPost: availablePostCredits > 0,
    activeBuckets: activeBuckets.map((b) => ({
      _id: b._id,
      packageName: b.packageNameSnapshot,
      planType: b.planType,
      billingCycle: b.billingCycle,
      remainingCredits: b.remainingCredits,
      totalCredits: b.totalCredits,
      startDate: b.startDate,
      endDate: b.endDate,
    })),
  };
};

// --- Bulk Author Quota Summary (avoids N+1 queries in listAuthorsService) ---
const getBulkAuthorQuotasService = async (authorIds = []) => {
  const quotaMap = new Map();
  if (!Array.isArray(authorIds) || authorIds.length === 0) {
    return quotaMap;
  }

  const now = new Date();
  await AuthorPackageHistory.updateMany(
    {
      author: { $in: authorIds },
      planType: "subscription",
      status: "active",
      endDate: { $lte: now },
    },
    {
      $set: {
        status: "expired",
        remainingCredits: 0,
      },
    }
  );

  const activeBuckets = await AuthorPackageHistory.find({
    author: { $in: authorIds },
    status: "active",
    remainingCredits: { $gt: 0 },
  })
    .sort({ planType: 1, endDate: 1, createdAt: 1 })
    .lean();

  const bucketsByAuthor = new Map();
  for (const b of activeBuckets) {
    const key = String(b.author);
    if (!bucketsByAuthor.has(key)) bucketsByAuthor.set(key, []);
    bucketsByAuthor.get(key).push(b);
  }

  for (const id of authorIds) {
    const key = String(id);
    const buckets = bucketsByAuthor.get(key) || [];
    const oneTimeCredits = buckets
      .filter((b) => b.planType === "one_time")
      .reduce((sum, b) => sum + b.remainingCredits, 0);
    const subscriptionCredits = buckets
      .filter((b) => b.planType === "subscription")
      .reduce((sum, b) => sum + b.remainingCredits, 0);
    const availablePostCredits = oneTimeCredits + subscriptionCredits;

    quotaMap.set(key, {
      availablePostCredits,
      oneTimeCredits,
      subscriptionCredits,
      canPost: availablePostCredits > 0,
      activeBuckets: buckets.map((b) => ({
        _id: b._id,
        packageName: b.packageNameSnapshot,
        planType: b.planType,
        billingCycle: b.billingCycle,
        remainingCredits: b.remainingCredits,
        totalCredits: b.totalCredits,
        startDate: b.startDate,
        endDate: b.endDate,
      })),
    });
  }

  return quotaMap;
};

// --- Assign / Upgrade / Add-On Package to Author ---
const assignPackageToAuthorService = async (payload, adminUser) => {
  await syncExpiredBucketsForAuthor(payload.authorId);

  const [author, pkg] = await Promise.all([
    User.findOne({
      _id: payload.authorId,
      role: ROLES.AUTHOR,
      isDeleted: { $ne: true },
    }),
    Package.findById(payload.packageId),
  ]);

  if (!author) throw createApiError(404, "Author account not found");
  if (!author.isActive) {
    throw createApiError(400, "Cannot assign a package to a deactivated author");
  }

  if (!pkg) throw createApiError(404, "Package not found");
  if (!pkg.isActive) {
    throw createApiError(400, "Cannot assign an inactive package");
  }

  const now = new Date();
  const billingCycle = payload.billingCycle || pkg.billingCycle || "one_time";
  const pricePaid =
    payload.pricePaid !== undefined
      ? payload.pricePaid
      : billingCycle === "yearly" && pkg.yearlyPrice !== null
      ? pkg.yearlyPrice
      : pkg.price;

  // Collision / Upgrade Guard (prevent smaller plan unless allowAddOn is true)
  if (!payload.allowAddOn) {
    const activeBuckets = await AuthorPackageHistory.find({
      author: author._id,
      status: "active",
      remainingCredits: { $gt: 0 },
    }).lean();

    if (activeBuckets.length > 0) {
      const cycleRank = { one_time: 1, monthly: 2, yearly: 3 };
      const highestActive = activeBuckets.reduce((max, b) =>
        (cycleRank[b.billingCycle] || 0) > (cycleRank[max.billingCycle] || 0)
          ? b
          : max
      );

      const newRank = cycleRank[billingCycle] || 1;
      const oldRank = cycleRank[highestActive.billingCycle] || 1;

      if (
        newRank < oldRank ||
        (newRank === oldRank && pkg.postLimit < highestActive.totalCredits)
      ) {
        throw createApiError(
          400,
          `Author already has an active "${highestActive.packageNameSnapshot}" plan. Please choose a higher package or enable allowAddOn.`
        );
      }
    }
  }

  let endDate = null;
  if (pkg.planType === "subscription") {
    const daysToAdd = billingCycle === "yearly" ? 365 : 30;
    endDate = new Date(now.getTime() + daysToAdd * 24 * 60 * 60 * 1000);
  }

  const totalCredits = pkg.postLimit || 0;

  const bucket = await AuthorPackageHistory.create({
    author: author._id,
    package: pkg._id,
    packageNameSnapshot: pkg.name,
    planType: pkg.planType,
    billingCycle,
    pricePaid,
    totalCredits,
    usedCredits: 0,
    remainingCredits: totalCredits,
    startDate: now,
    endDate,
    status: totalCredits > 0 ? "active" : "exhausted",
    notes: payload.notes || "",
    assignedBy: adminUser._id,
  });

  const quota = await getAuthorQuotaService(author._id);
  return { bucket, quota };
};
// --- Full Author History (Admin) ---
const getAuthorPackageHistoryService = async (authorId) => {
  const authorExists = await User.exists({
    _id: authorId,
    role: ROLES.AUTHOR,
    isDeleted: { $ne: true },
  });

  if (!authorExists) {
    throw createApiError(404, "Author account not found");
  }

  await syncExpiredBucketsForAuthor(authorId);

  return AuthorPackageHistory.find({ author: authorId })
    .sort({ createdAt: -1 })
    .populate("package", "name slug planType")
    .populate("assignedBy", "name email")
    .lean();
};

// --- Atomic Priority Credit Deduction (used in blog.service.js) ---
// Priority: 1) one_time (oldest first) -> 2) subscription (earliest endDate first)
const consumeAuthorCreditAtomic = async (authorId) => {
  await syncExpiredBucketsForAuthor(authorId);
  const now = new Date();

  let bucket = await AuthorPackageHistory.findOneAndUpdate(
    {
      author: authorId,
      planType: "one_time",
      status: "active",
      remainingCredits: { $gt: 0 },
    },
    { $inc: { remainingCredits: -1, usedCredits: 1 } },
    { new: true, sort: { createdAt: 1 } }
  );

  if (!bucket) {
    bucket = await AuthorPackageHistory.findOneAndUpdate(
      {
        author: authorId,
        planType: "subscription",
        status: "active",
        endDate: { $gt: now },
        remainingCredits: { $gt: 0 },
      },
      { $inc: { remainingCredits: -1, usedCredits: 1 } },
      { new: true, sort: { endDate: 1 } }
    );
  }

  if (!bucket) {
    throw createApiError(
      403,
      "You have no remaining active blog post credits. Please purchase or upgrade a package to continue posting."
    );
  }

  if (bucket.remainingCredits === 0) {
    await AuthorPackageHistory.findOneAndUpdate(
      { _id: bucket._id, remainingCredits: 0 },
      { $set: { status: "exhausted" } }
    );
  }

  return bucket._id;
};

// --- Refund Credit if Blog.create Fails (Atomic) ---
const refundAuthorCredit = async (bucketId) => {
  if (!bucketId) return null;
  const now = new Date();

  return AuthorPackageHistory.findOneAndUpdate(
    {
      _id: bucketId,
      usedCredits: { $gt: 0 },
      $or: [
        { planType: "one_time" },
        { planType: "subscription", endDate: { $gt: now } },
      ],
    },
    {
      $inc: { remainingCredits: 1, usedCredits: -1 },
      $set: { status: "active" },
    },
    { new: true }
  );
};

module.exports = {
  syncExpiredBucketsForAuthor,
  createPackageService,
  getPublicPackagesService,
  listAdminPackagesService,
  updatePackageService,
  togglePackageStatusService,
  deletePackageService,
  getAuthorQuotaService,
  getBulkAuthorQuotasService,
  assignPackageToAuthorService,
  getAuthorPackageHistoryService,
  consumeAuthorCreditAtomic,
  refundAuthorCredit,
};