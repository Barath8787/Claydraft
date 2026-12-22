import mongoose from "mongoose";

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Please enter product name"],
    trim: true,
  },
  price: {
    type: Number,
    required: [true, "Please enter product price"],
    min: [0, "Price cannot be negative"],
  },
  description: {
    type: String,
    required: [true, "Please enter product description"],
    trim: true,
  },
  ratings: {
    type: Number,
    default: 0,
    min: [0, "Ratings cannot be less than 0"],
    max: [5, "Ratings cannot exceed 5"],
  },
  images: [
    {
      public_id: { type: String, required: [true, "Please enter public ID"] },
      url: { type: String, required: [true, "Please enter image URL"] },
    },
  ],
  category: {
    type: String,
    required: [true, "Please enter category"],
    trim: true,
  },
  stock: {
    type: Number,
    required: [true, "Please enter stock quantity"],
    min: [0, "Stock cannot be negative"],
    default: 1,
  },
  numOfReviews: {
    type: Number,
    default: 0,
    min: [0, "Number of reviews cannot be negative"],
  },

  reviews: [
    {
      user: {
        type: mongoose.Schema.ObjectId,
        ref: "User",
        required: true,
      },
      name: { type: String, required: [true, "Please enter your name"] },
      rating: {
        type: Number,
        required: [true, "Please enter a rating"],
        min: [1, "Rating must be at least 1"],
        max: [5, "Rating cannot exceed 5"],
      },
      comment: {
        type: String,
        required: [true, "Please enter your comment"],
        trim: true,
      },
    },
  ],
  user: {
    type: mongoose.Schema.ObjectId,
    ref: "User",
    required: true,
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// Indexes for common product catalog filtering and sorting queries
productSchema.index({ category: 1, price: 1 });
productSchema.index({ createdAt: -1 });

const Product = mongoose.model("Product", productSchema);
export default Product;
