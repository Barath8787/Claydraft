import ErrorHandler from "../helper/errorHandler.js";

// Global error-handling middleware
export default (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.message = err.message || "Internal Server Error";

  // Malformed JSON request body
  if (
    err.type === "entity.parse.failed" ||
    (err instanceof SyntaxError && err.status === 400 && "body" in err)
  ) {
    err = new ErrorHandler("Invalid JSON payload", 400);
  }

  // Request payload exceeded configured size limit
  if (err.type === "entity.too.large") {
    err = new ErrorHandler("Request payload is too large", 413);
  }

  // Invalid MongoDB ObjectId error
  if (err.name === "CastError") {
    err = new ErrorHandler(`Resource not found. Invalid: ${err.path}`, 400);
  }

  // Mongoose validation error
  if (err.name === "ValidationError") {
    const message = Object.values(err.errors || {})
      .map((val) => val.message)
      .join(", ");
    err = new ErrorHandler(message || "Validation failed", 400);
  }

  // Duplicate key error (guard against missing keyValue)
  if (err.code === 11000) {
    const fields = Object.keys(err.keyValue || {});
    const label = fields.length > 0 ? fields.join(", ") : "value";
    err = new ErrorHandler(`this ${label} already exists`, 400);
  }

  // File upload validation errors from Multer
  if (err.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Each image must be 5 MB or smaller"
        : err.code === "LIMIT_FILE_COUNT"
          ? "You can upload up to 5 images at once"
          : err.message;
    err = new ErrorHandler(message, 400);
  }

  // Invalid or expired JWT errors
  if (err.name === "JsonWebTokenError") {
    err = new ErrorHandler("Invalid token, please login again", 401);
  }
  if (err.name === "TokenExpiredError") {
    err = new ErrorHandler("Token expired, please login again", 401);
  }

  // Always log unexpected server errors internally before masking client response
  if (err.statusCode >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err);
  }

  const responseMessage =
    process.env.NODE_ENV === "production" && err.statusCode >= 500
      ? "Internal Server Error"
      : err.message;

  res.status(err.statusCode).json({
    success: false,
    message: responseMessage,
  });
};
