import Coupon from "../models/couponModel.js";
import User from "../models/userModel.js";
import ErrorHandler from "../helper/errorHandler.js";
import { sendEmail } from "../helper/sendMailer.js";
import {
  buildEmailLayout,
  escapeHtml,
  normalizeEmail,
  pickFields,
  readTrimmedString,
  roundCurrency,
} from "../helper/utils.js";

const EMAIL_BATCH_SIZE = 5;
const ALLOWED_COUPON_FIELDS = [
  "code",
  "description",
  "discountType",
  "discountValue",
  "minOrderAmount",
  "maxDiscountAmount",
  "expiresAt",
  "usageLimit",
  "perUserLimit",
  "isPublic",
  "allowedUsers",
  "isActive",
];

// Check whether a coupon still has global usage remaining
const hasGlobalUsageLeft = (coupon) =>
  coupon.usageLimit === null || coupon.usedCount < coupon.usageLimit;

// Get how many times a given user has already used a coupon
const getUserCouponUsageCount = (coupon, userId) => {
  const entry = coupon.usedBy.find(
    (item) => item.user.toString() === userId.toString(),
  );
  return entry ? entry.count : 0;
};

// Format discount text for email display (e.g. "10% OFF" or "200 OFF")
const formatDiscountText = (coupon) =>
  coupon.discountType === "percentage"
    ? `${coupon.discountValue}% OFF`
    : `${coupon.discountValue} OFF`;

// Project safe customer-facing coupon fields without leaking admin metadata
const formatPublicCoupon = (coupon, extra = {}) => ({
  code: coupon.code,
  description: coupon.description,
  discountType: coupon.discountType,
  discountValue: coupon.discountValue,
  minOrderAmount: coupon.minOrderAmount,
  maxDiscountAmount: coupon.maxDiscountAmount,
  expiresAt: coupon.expiresAt,
  ...extra,
});

// Validate business rules on coupon creation or updates
const validateCouponPayload = (payload, existing = null) => {
  const discountType = payload.discountType ?? existing?.discountType;
  const discountValue = Number(
    payload.discountValue ?? existing?.discountValue,
  );
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    throw new ErrorHandler("Discount value must be greater than 0", 400);
  }
  if (discountType === "percentage" && discountValue > 100) {
    throw new ErrorHandler("Percentage discount cannot exceed 100", 400);
  }
  if (payload.maxDiscountAmount !== undefined && payload.maxDiscountAmount !== null) {
    const maxDiscount = Number(payload.maxDiscountAmount);
    if (!Number.isFinite(maxDiscount) || maxDiscount <= 0) {
      throw new ErrorHandler("Maximum discount amount must be greater than 0", 400);
    }
  }
  if (payload.expiresAt !== undefined) {
    const expiryDate = new Date(payload.expiresAt);
    if (Number.isNaN(expiryDate.getTime()) || expiryDate <= new Date()) {
      throw new ErrorHandler("Coupon expiry date must be in the future", 400);
    }
  }
};

// Build escaped HTML email body for sending a coupon code using the shared email layout
const buildCouponEmailHtml = (coupon, userName) => {
  const discountText = formatDiscountText(coupon);
  const bodyHtml = `
    <p style="margin-top:0;font-size:16px;">Hi ${escapeHtml(userName || "there")},</p>
    <p style="font-size:15px;line-height:24px;">${escapeHtml(
      coupon.description ||
        `Use the coupon code below at checkout to enjoy ${discountText}.`,
    )}</p>
    <div style="margin:24px 0;padding:16px;text-align:center;background:#f3f4f6;border:2px dashed #2563eb;border-radius:8px;">
      <span style="font-size:22px;font-weight:bold;letter-spacing:2px;color:#111827;">${escapeHtml(coupon.code)}</span>
    </div>
    <p style="font-size:14px;color:#6b7280;margin-bottom:6px;">${escapeHtml(
      coupon.minOrderAmount > 0
        ? `Minimum order amount: ${coupon.minOrderAmount}`
        : "No minimum order amount",
    )}</p>
    <p style="font-size:14px;color:#6b7280;margin-top:0;">Valid until: ${escapeHtml(coupon.expiresAt.toDateString())}</p>`;

  return buildEmailLayout({
    title: "Special Offer For You",
    subtitle: discountText,
    bodyHtml,
  });
};

// Build base atomic filter ensuring a coupon is active, unexpired, allowed, and under global limit
const buildRedeemBaseFilter = (couponId, userId) => ({
  _id: couponId,
  isActive: true,
  expiresAt: { $gt: new Date() },
  $and: [
    { $or: [{ allowedUsers: { $size: 0 } }, { allowedUsers: userId }] },
    {
      $or: [
        { usageLimit: null },
        { $expr: { $lt: ["$usedCount", "$usageLimit"] } },
      ],
    },
  ],
});

// Increment coupon usage count for a user who already has an entry in usedBy
const incrementExistingCouponUser = (coupon, userId) =>
  Coupon.findOneAndUpdate(
    {
      ...buildRedeemBaseFilter(coupon._id, userId),
      usedBy: {
        $elemMatch: { user: userId, count: { $lt: coupon.perUserLimit } },
      },
    },
    { $inc: { usedCount: 1, "usedBy.$.count": 1 } },
    { new: true },
  );

// Validate a coupon against user eligibility, limits, expiry, and order amount; returns discount math
export const calculateCouponDiscount = async (code, orderAmount, userId) => {
  const cleanCode = readTrimmedString(code);
  const amount = Number(orderAmount);
  if (!cleanCode) {
    throw new ErrorHandler("Coupon code is required", 400);
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new ErrorHandler("Valid order amount is required", 400);
  }

  const coupon = await Coupon.findOne({ code: cleanCode.toUpperCase() });
  if (!coupon || !coupon.isActive) {
    throw new ErrorHandler("Invalid or inactive coupon code", 404);
  }
  if (coupon.expiresAt < new Date()) {
    throw new ErrorHandler("Coupon has expired", 400);
  }
  if (!hasGlobalUsageLeft(coupon)) {
    throw new ErrorHandler("Coupon usage limit reached", 400);
  }

  if (coupon.allowedUsers.length > 0) {
    const isAllowed = coupon.allowedUsers.some(
      (id) => id.toString() === userId.toString(),
    );
    if (!isAllowed) {
      throw new ErrorHandler(
        "This coupon is not available for your account",
        403,
      );
    }
  }

  if (getUserCouponUsageCount(coupon, userId) >= coupon.perUserLimit) {
    throw new ErrorHandler(
      "You have already reached the usage limit for this coupon",
      400,
    );
  }
  if (amount < coupon.minOrderAmount) {
    throw new ErrorHandler(
      `Minimum order amount for this coupon is ${coupon.minOrderAmount}`,
      400,
    );
  }

  let discount =
    coupon.discountType === "percentage"
      ? (amount * coupon.discountValue) / 100
      : coupon.discountValue;
  if (coupon.maxDiscountAmount !== null) {
    discount = Math.min(discount, coupon.maxDiscountAmount);
  }
  discount = roundCurrency(Math.min(discount, amount));

  return { coupon, discount, finalAmount: roundCurrency(amount - discount) };
};

// Atomically reserve one coupon use for a user (retries increment once if first insert raced)
export const redeemCouponAtomic = async (coupon, userId) => {
  const existingUpdated = await incrementExistingCouponUser(coupon, userId);
  if (existingUpdated) {
    return existingUpdated;
  }

  const newEntryUpdated = await Coupon.findOneAndUpdate(
    {
      ...buildRedeemBaseFilter(coupon._id, userId),
      "usedBy.user": { $ne: userId },
    },
    {
      $inc: { usedCount: 1 },
      $push: { usedBy: { user: userId, count: 1 } },
    },
    { new: true },
  );
  if (newEntryUpdated) {
    return newEntryUpdated;
  }

  // Retry existing-user increment once in case a concurrent request inserted usedBy first
  return incrementExistingCouponUser(coupon, userId);
};

// Atomically release one reserved coupon use when an order is rolled back or cancelled
export const releaseCouponUsage = async (couponCode, userId) => {
  if (!couponCode || !userId) {
    return;
  }
  const updated = await Coupon.findOneAndUpdate(
    {
      code: String(couponCode).trim().toUpperCase(),
      usedCount: { $gt: 0 },
      usedBy: { $elemMatch: { user: userId, count: { $gt: 0 } } },
    },
    { $inc: { usedCount: -1, "usedBy.$.count": -1 } },
    { new: true },
  );

  if (updated) {
    await Coupon.updateOne(
      { _id: updated._id },
      { $pull: { usedBy: { user: userId, count: { $lte: 0 } } } },
    );
  }
};

// Public endpoint to list active, public, non-expired coupons for offers/checkout UI
export const getPublicCoupons = async (req, res, next) => {
  const coupons = await Coupon.find({
    isActive: true,
    isPublic: true,
    expiresAt: { $gt: new Date() },
    allowedUsers: { $size: 0 },
  }).sort("expiresAt");

  res.status(200).json({
    success: true,
    coupons: coupons
      .filter(hasGlobalUsageLeft)
      .map((coupon) => formatPublicCoupon(coupon)),
  });
};

// Authenticated endpoint to list coupons usable by the logged-in user (assigned + public)
export const getMyCoupons = async (req, res, next) => {
  const userId = req.user._id;
  const coupons = await Coupon.find({
    isActive: true,
    expiresAt: { $gt: new Date() },
    $or: [
      { allowedUsers: userId },
      { isPublic: true, allowedUsers: { $size: 0 } },
    ],
  }).sort("expiresAt");

  const availableCoupons = coupons
    .filter(
      (coupon) =>
        hasGlobalUsageLeft(coupon) &&
        getUserCouponUsageCount(coupon, userId) < coupon.perUserLimit,
    )
    .map((coupon) =>
      formatPublicCoupon(coupon, {
        isPersonal: coupon.allowedUsers.length > 0,
        remainingUsesForYou:
          coupon.perUserLimit - getUserCouponUsageCount(coupon, userId),
      }),
    );

  res.status(200).json({
    success: true,
    coupons: availableCoupons,
  });
};

// Validate a coupon code and preview the discount for a given order amount
export const applyCoupon = async (req, res, next) => {
  const { code, orderAmount } = req.body;
  const { coupon, discount, finalAmount } = await calculateCouponDiscount(
    code,
    orderAmount,
    req.user._id,
  );

  res.status(200).json({
    success: true,
    coupon: {
      code: coupon.code,
      description: coupon.description,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
    },
    discount,
    finalAmount,
  });
};

// Admin endpoint to assign a coupon to specific users and/or email it in rate-friendly batches
export const sendCouponToUsers = async (req, res, next) => {
  const { emails, sendToAll = false, assignToUsers } = req.body;
  if (sendToAll && assignToUsers === true) {
    return next(
      new ErrorHandler(
        "Cannot combine sendToAll with assignToUsers (it would block future signups)",
        400,
      ),
    );
  }

  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) {
    return next(new ErrorHandler("Coupon not found", 404));
  }
  if (!coupon.isActive) {
    return next(new ErrorHandler("Cannot send an inactive coupon", 400));
  }
  if (coupon.expiresAt < new Date()) {
    return next(new ErrorHandler("Cannot send an expired coupon", 400));
  }
  if (!hasGlobalUsageLeft(coupon)) {
    return next(new ErrorHandler("Coupon usage limit reached", 400));
  }

  let users = [];
  if (sendToAll) {
    users = await User.find().select("name email");
  } else {
    if (!Array.isArray(emails) || emails.length === 0) {
      return next(
        new ErrorHandler(
          "Provide an emails array or set sendToAll to true",
          400,
        ),
      );
    }
    const normalizedEmails = [
      ...new Set(emails.map(normalizeEmail).filter(Boolean)),
    ];
    users = await User.find({ email: { $in: normalizedEmails } }).select(
      "name email",
    );
  }

  if (users.length === 0) {
    return next(new ErrorHandler("No matching users found", 404));
  }

  const shouldAssign =
    assignToUsers !== undefined
      ? Boolean(assignToUsers)
      : !sendToAll && !coupon.isPublic;

  let assignedCount = 0;
  if (shouldAssign) {
    const userIds = users.map((user) => user._id);
    await Coupon.findByIdAndUpdate(coupon._id, {
      $addToSet: { allowedUsers: { $each: userIds } },
    });
    assignedCount = userIds.length;
  }

  const discountText = formatDiscountText(coupon);
  const subject = `Special Coupon: ${coupon.code} (${discountText})`;
  const failedEmails = [];
  let sentCount = 0;

  for (let i = 0; i < users.length; i += EMAIL_BATCH_SIZE) {
    const batch = users.slice(i, i + EMAIL_BATCH_SIZE);
    await Promise.all(
      batch.map(async (user) => {
        const message = `Hi ${user.name || "there"},\n\nUse coupon code ${coupon.code} to get ${discountText}.\n${coupon.description ? `${coupon.description}\n` : ""}Valid until: ${coupon.expiresAt.toDateString()}\n`;
        try {
          await sendEmail({
            email: user.email,
            subject,
            message,
            html: buildCouponEmailHtml(coupon, user.name),
          });
          sentCount += 1;
        } catch {
          failedEmails.push(user.email);
        }
      }),
    );
  }

  res.status(200).json({
    success: true,
    message: `Coupon sent to ${sentCount} user(s)`,
    sentCount,
    assignedCount,
    failedEmails,
  });
};

// Get all coupons (admin)
export const getAllCoupons = async (req, res, next) => {
  const coupons = await Coupon.find().sort("-createdAt");
  res.status(200).json({
    success: true,
    coupons,
  });
};

// Create a new coupon using whitelisted fields and validated rules (admin)
export const createCoupon = async (req, res, next) => {
  const payload = pickFields(req.body, ALLOWED_COUPON_FIELDS);
  validateCouponPayload(payload);

  const coupon = await Coupon.create(payload);
  res.status(201).json({
    success: true,
    message: "Coupon created successfully",
    coupon,
  });
};

// Update an existing coupon using whitelisted fields and validated rules (admin)
export const updateCoupon = async (req, res, next) => {
  const existing = await Coupon.findById(req.params.id);
  if (!existing) {
    return next(new ErrorHandler("Coupon not found", 404));
  }

  const payload = pickFields(req.body, ALLOWED_COUPON_FIELDS);
  validateCouponPayload(payload, existing);

  const coupon = await Coupon.findByIdAndUpdate(req.params.id, payload, {
    new: true,
    runValidators: true,
  });

  res.status(200).json({
    success: true,
    message: "Coupon updated successfully",
    coupon,
  });
};

// Delete a coupon (admin)
export const deleteCoupon = async (req, res, next) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) {
    return next(new ErrorHandler("Coupon not found", 404));
  }

  res.status(200).json({
    success: true,
    message: "Coupon deleted successfully",
  });
};
