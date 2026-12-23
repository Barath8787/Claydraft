import express from "express";
import multer from "multer";
import ErrorHandler from "../helper/errorHandler.js";
import { roleBasedAccess, verifyToken } from "../helper/userAuth.js";
import {
  uploadProductImages,
  deleteUploadedImage,
} from "../controller/uploadController.js";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES_PER_UPLOAD = 5;

// Keep uploads in memory (safe for ephemeral hosts like Render) and restrict type/size
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: MAX_IMAGES_PER_UPLOAD,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      return cb(
        new ErrorHandler("Only JPG, PNG, WEBP, and GIF images are allowed", 400),
      );
    }
    cb(null, true);
  },
});

const router = express.Router();

// Admin endpoint to upload up to 5 product images to Cloudinary
router
  .route("/admin/upload")
  .post(
    verifyToken,
    roleBasedAccess("admin"),
    upload.array("images", MAX_IMAGES_PER_UPLOAD),
    uploadProductImages,
  )
  .delete(verifyToken, roleBasedAccess("admin"), deleteUploadedImage);

export default router;
