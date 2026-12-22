import app from "./app.js";
import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { connectDB } from "./config/db.js";

// Exit cleanly on synchronous uncaught exceptions before continuing in a broken state
process.on("uncaughtException", (err) => {
  console.error("Uncaught Exception:", err.message);
  process.exit(1);
});

// Resolve config.env relative to this file so it loads regardless of working directory
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "config", "config.env") });

let server;

// Verify required environment variables exist before connecting or starting HTTP server
const validateEnv = () => {
  const required = ["DB_URL", "JWT_SECRET", "JWT_EXPIRE"];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(", ")}`);
    process.exit(1);
  }
};

// Gracefully close HTTP server and database connection before exiting
const shutdown = async (reason, exitCode = 1) => {
  console.error(`Shutting down server (${reason})...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
  process.exit(exitCode);
};

// Handle unhandled promise rejections and OS termination signals gracefully
process.on("unhandledRejection", (err) => {
  console.error("Unhandled Rejection:", err?.message || err);
  shutdown("unhandledRejection", 1);
});
process.on("SIGTERM", () => shutdown("SIGTERM", 0));
process.on("SIGINT", () => shutdown("SIGINT", 0));

// Boot database connection and start Express server
const startServer = async () => {
  validateEnv();
  await connectDB();

  const PORT = process.env.PORT || 3000;
  server = app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
  });
};

startServer();
