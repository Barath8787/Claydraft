import mongoose from "mongoose";

// Schema for discount coupons applied at checkout
const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: [true, "Please enter coupon code"],
      unique: true,
      uppercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    discountType: {
      type: String,
      enum: ["percentage", "fixed"],
      required: [true, "Please specify discount type"],
    },
    discountValue: {
      type: Number,
      required: [true, "Please enter discount value"],
      min: [0, "Discount value cannot be negative"],
    },
    minOrderAmount: {
      type: Number,
      default: 0,
      min: [0, "Minimum order amount cannot be negative"],
    },
    maxDiscountAmount: {
      type: Number,
      default: null,
      min: [0, "Maximum discount amount cannot be negative"],
    },
    expiresAt: {
      type: Date,
      required: [true, "Please enter coupon expiry date"],
    },
    usageLimit: {
      type: Number,
      default: null,
      min: [1, "Usage limit must be at least 1"],
    },
    usedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    perUserLimit: {
      type: Number,
      default: 1,
      min: [1, "Per-user limit must be at least 1"],
    },
    usedBy: [
      {
        user: {
          type: mongoose.Schema.ObjectId,
          ref: "User",
          required: true,
        },
        count: {
          type: Number,
          default: 1,
          min: 1,
        },
      },
    ],
    isPublic: {
      type: Boolean,
      default: true,
    },
    allowedUsers: [
      {
        type: mongoose.Schema.ObjectId,
        ref: "User",
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

// Index for querying active public coupons by expiration date
couponSchema.index({ isActive: 1, isPublic: 1, expiresAt: 1 });

const Coupon = mongoose.model("Coupon", couponSchema);
export default Coupon;
