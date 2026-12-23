import express from "express";
import cookieParser from "cookie-parser";

import product from "./routes/productRoutes.js";
import userRouter from "./routes/userRouter.js";
import orderRouter from "./routes/orderRoute.js";
import cartRouter from "./routes/cartRoute.js";
import wishlistRouter from "./routes/wishlistRoute.js";
import categoryRouter from "./routes/categoryRoute.js";
import couponRouter from "./routes/couponRoute.js";
import adminRouter from "./routes/adminRoute.js";
import uploadRouter from "./routes/uploadRoute.js";

import errorMiddleware from "./middleWare/error.js";
import ErrorHandler from "./helper/errorHandler.js";
import { createRateLimiter } from "./helper/rateLimiter.js";

const app = express();

// Hide Express fingerprint header
app.disable("x-powered-by");

// Trust first reverse proxy so req.ip reflects the real client IP behind Render/Nginx/Cloudflare
app.set("trust proxy", 1);

// Enable extended query parsing so nested filters like price[gte]=100 work in Express 5
app.set("query parser", "extended");

// Set basic HTTP security headers on every response
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  if (process.env.NODE_ENV === "production") {
    res.setHeader(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains",
    );
  }
  next();
});

// Configure CORS using explicit allowed origins from FRONTEND_URL (read per request after dotenv loads)
app.use((req, res, next) => {
  const allowedOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  const origin = req.headers.origin;

  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type,Authorization",
    );
  }
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

// Core body and cookie parsing middleware with strict JSON payload size limit
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

// Guarantee req.body is always an object so missing Content-Type headers never crash destructuring
app.use((req, res, next) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    req.body = {};
  }
  next();
});

// Rate limiters for global API protection and sensitive endpoints
const apiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 300,
  message: "Too many requests from this IP, please try again later",
});
const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  message: "Too many auth attempts, please try again later",
});
const actionLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: "Too many requests, please slow down and try again later",
});

app.use("/api/v1", apiLimiter);
app.use("/api/v1/login", authLimiter);
app.use("/api/v1/register", authLimiter);
app.use("/api/v1/password/forget", authLimiter);
app.use("/api/v1/password/reset", authLimiter);
app.use("/api/v1/coupon/apply", actionLimiter);
app.use("/api/v1/new/order", actionLimiter);
app.use("/api/v1/product/review", actionLimiter);

// Health check endpoint to verify server availability
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    status: "ok",
    uptime: process.uptime(),
  });
});

// Routes
app.use("/api/v1", product);
app.use("/api/v1", userRouter);
app.use("/api/v1", orderRouter);
app.use("/api/v1", cartRouter);
app.use("/api/v1", wishlistRouter);
app.use("/api/v1", categoryRouter);
app.use("/api/v1", couponRouter);
app.use("/api/v1", adminRouter);
app.use("/api/v1", uploadRouter);

// Return JSON 404 for unknown routes instead of default HTML
app.use((req, res, next) => {
  next(new ErrorHandler(`Route not found: ${req.originalUrl}`, 404));
});

// Error middleware — always keep this at the end
app.use(errorMiddleware);

export default app;
