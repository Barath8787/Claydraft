import { v2 as cloudinary } from "cloudinary";

let isConfigured = false;

// Check whether all required Cloudinary credentials exist in environment variables
export const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
  );

// Lazily configure Cloudinary once (after dotenv loads environment variables)
const ensureCloudinary = () => {
  if (!isConfigured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
      secure: true,
    });
    isConfigured = true;
  }
};

// Stream an in-memory image buffer to Cloudinary and return { public_id, url }
export const uploadImageBuffer = (buffer, folder = "claydraft/products") => {
  ensureCloudinary();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error || !result) {
          return reject(error || new Error("Image upload failed"));
        }
        resolve({
          public_id: result.public_id,
          url: result.secure_url,
        });
      },
    );
    stream.end(buffer);
  });
};

// Remove a hosted Cloudinary image (no-op for unconfigured env or non-Cloudinary IDs)
export const deleteCloudinaryImage = async (publicId) => {
  if (!publicId || !isCloudinaryConfigured()) {
    return;
  }
  ensureCloudinary();
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
  } catch (err) {
    console.error(`Failed to delete Cloudinary image ${publicId}:`, err.message);
  }
};
