import mongoose from "mongoose";

// Schema for customer orders with validated statuses, coupon snapshot, and soft delete
const orderSchema = new mongoose.Schema({
  shippingAddress: {
    address: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      required: true,
      trim: true,
    },
    pincode: {
      type: String,
      required: true,
      trim: true,
      match: [/^\d{4,10}$/, "Please enter a valid pincode"],
    },
    phoneNo: {
      type: String,
      required: true,
      trim: true,
      match: [/^\+?\d{7,15}$/, "Please enter a valid phone number"],
    },
  },

  orderItems: [
    {
      name: {
        type: String,
        required: true,
        trim: true,
      },
      price: {
        type: Number,
        required: true,
        min: [0, "Item price cannot be negative"],
      },
      quantity: {
        type: Number,
        required: true,
        min: [1, "Quantity must be at least 1"],
      },
      image: {
        type: String,
        default: "",
      },
      product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true,
      },
    },
  ],

  orderStatus: {
    type: String,
    required: true,
    enum: ["Processing", "Shipped", "Delivered", "Cancelled"],
    default: "Processing",
  },

  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  paymentInfo: {
    id: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      required: true,
      enum: ["Pending", "Paid", "Failed", "COD"],
      default: "Pending",
    },
    verified: {
      type: Boolean,
      default: false,
    },
    paidAt: {
      type: Date,
    },
  },

  itemPrice: {
    type: Number,
    required: true,
    default: 0,
    min: [0, "Item price cannot be negative"],
  },

  discountPrice: {
    type: Number,
    required: true,
    default: 0,
    min: [0, "Discount price cannot be negative"],
  },

  coupon: {
    code: {
      type: String,
      uppercase: true,
      trim: true,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: [0, "Coupon discount cannot be negative"],
    },
  },

  taxPrice: {
    type: Number,
    required: true,
    default: 0,
    min: [0, "Tax price cannot be negative"],
  },

  shippingPrice: {
    type: Number,
    required: true,
    default: 0,
    min: [0, "Shipping price cannot be negative"],
  },

  totalPrice: {
    type: Number,
    required: true,
    default: 0,
    min: [0, "Total price cannot be negative"],
  },

  deliveredAt: {
    type: Date,
  },

  cancelledAt: {
    type: Date,
  },

  returnRequest: {
    status: {
      type: String,
      enum: ["None", "Requested", "Approved", "Rejected", "Completed"],
      default: "None",
    },
    reason: {
      type: String,
      trim: true,
    },
    requestedAt: {
      type: Date,
    },
  },

  idempotencyKey: {
    type: String,
    trim: true,
  },

  isDeleted: {
    type: Boolean,
    default: false,
  },

  deletedAt: {
    type: Date,
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Indexes for fast order history, admin filtering, and duplicate-submit protection
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, isDeleted: 1 });
orderSchema.index(
  { user: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: "string" } },
  },
);

export default mongoose.model("Order", orderSchema);
