import mongoose from "mongoose";
import validator from "validator";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";

// Remove sensitive authentication fields from serialized user objects
const stripSensitiveUserFields = (doc, ret) => {
  delete ret.password;
  delete ret.resetpasswordToken;
  delete ret.resetpasswordExpire;
  delete ret.__v;
  return ret;
};

// Schema for application users, saved addresses, and wishlist references
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: [30, "Name cannot exceed 30 characters"],
      minlength: [4, "Name should have more than 4 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      validate: [validator.isEmail, "Please enter a valid email"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password should have at least 6 characters"],
      select: false,
    },
    passwordChangedAt: {
      type: Date,
    },
    avatar: {
      public_id: { type: String },
      url: { type: String },
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    addresses: [
      {
        fullName: { type: String, trim: true },
        address: {
          type: String,
          required: [true, "Address is required"],
          trim: true,
        },
        city: { type: String, required: [true, "City is required"], trim: true },
        state: {
          type: String,
          required: [true, "State is required"],
          trim: true,
        },
        pincode: {
          type: String,
          required: [true, "Pincode is required"],
          trim: true,
          match: [/^\d{4,10}$/, "Please enter a valid pincode"],
        },
        phoneNo: {
          type: String,
          required: [true, "Phone number is required"],
          trim: true,
          match: [/^\+?\d{7,15}$/, "Please enter a valid phone number"],
        },
        isDefault: { type: Boolean, default: false },
      },
    ],
    wishlist: [
      {
        type: mongoose.Schema.ObjectId,
        ref: "Product",
      },
    ],
    resetpasswordToken: String,
    resetpasswordExpire: Date,
  },
  {
    timestamps: true,
    toJSON: { transform: stripSensitiveUserFields },
    toObject: { transform: stripSensitiveUserFields },
  },
);

// Hash password on change and record passwordChangedAt to invalidate old JWTs
userSchema.pre("save", async function () {
  if (!this.isModified("password")) {
    return;
  }
  this.password = await bcrypt.hash(this.password, 10);
  if (!this.isNew) {
    // Subtract 1 second so a JWT issued immediately after save remains valid
    this.passwordChangedAt = new Date(Date.now() - 1000);
  }
});

// Sign a JWT containing the user's ID
userSchema.methods.getJWTToken = function () {
  return jwt.sign({ id: this._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE,
  });
};

// Compare a plain-text password against the stored bcrypt hash
userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Generate a hashed password reset token with a 10-minute expiry
userSchema.methods.getforgetpasswordToken = function () {
  const resetToken = crypto.randomBytes(20).toString("hex");
  this.resetpasswordToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");
  this.resetpasswordExpire = Date.now() + 10 * 60 * 1000;
  return resetToken;
};

export default mongoose.model("User", userSchema);
