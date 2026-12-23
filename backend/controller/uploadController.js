import ErrorHandler from "../helper/errorHandler.js";
import {
  deleteCloudinaryImage,
  isCloudinaryConfigured,
  uploadImageBuffer,
} from "../helper/cloudinary.js";

// Upload one or more product images to Cloudinary and return [{ public_id, url }]
export const uploadProductImages = async (req, res, next) => {
  if (!isCloudinaryConfigured()) {
    return next(
      new ErrorHandler(
        "Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to environment variables.",
        503,
      ),
    );
  }

  const files = req.files || [];
  if (files.length === 0) {
    return next(new ErrorHandler("Please select at least one image file", 400));
  }

  const images = await Promise.all(
    files.map((file) => uploadImageBuffer(file.buffer, "claydraft/products")),
  );

  res.status(201).json({
    success: true,
    images,
  });
};

// Delete a single uploaded Cloudinary image (e.g. removed before saving a product)
export const deleteUploadedImage = async (req, res, next) => {
  const { publicId } = req.body;
  if (!publicId || typeof publicId !== "string" || !publicId.trim()) {
    return next(new ErrorHandler("publicId is required", 400));
  }
  if (!publicId.startsWith("claydraft/")) {
    return next(new ErrorHandler("Invalid image publicId", 400));
  }

  await deleteCloudinaryImage(publicId.trim());

  res.status(200).json({
    success: true,
    message: "Image removed",
  });
};
