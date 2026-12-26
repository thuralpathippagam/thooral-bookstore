import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";

import authRoutes from "./routes/authRoutes";
import bookRoutes from "./routes/bookRoutes";
import categoryRoutes from "./routes/categoryRoutes";
import cartRoutes from "./routes/cartRoutes";
import addressRoutes from "./routes/addressRoutes";
import couponRoutes from "./routes/couponRoutes";
import orderRoutes from "./routes/orderRoutes";
import adminRoutes from "./routes/adminRoutes";
import contactRoutes from "./routes/contactRoutes";
import contentRoutes from "./routes/contentRoutes";
import membershipRoutes from "./routes/membershipRoutes";
import webhookRoutes from "./routes/webhookRoutes";
import { createRateLimiter } from "./middleware/rateLimit";

const app = express();
app.set("trust proxy", 1);

// Middlewares

const normalizeOrigin = (value?: string) => value?.trim().replace(/\/+$/, "") || "";

const allowedOrigins = new Set(
  [
    "http://localhost:5173",
    "https://book-store-umber-two.vercel.app",
    "https://book-store-ukx2llw1u-aravindan1.vercel.app",
    process.env.FRONTEND_URL,
    process.env.GOOGLE_FRONTEND_ORIGIN,
    ...(process.env.ALLOWED_ORIGINS?.split(",") || []),
  ]
    .map(normalizeOrigin)
    .filter(Boolean)
);

app.use((req: Request, res: Response, next: NextFunction) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
  const forwardedProto = req.headers["x-forwarded-proto"];
  const isHttps = req.secure || (typeof forwardedProto === "string" && forwardedProto.split(",")[0].trim() === "https");
  if (process.env.NODE_ENV === "production" && isHttps) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(normalizeOrigin(origin))) {
        callback(null, true);
      } else {
        callback(new Error("Origin is not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

// Razorpay webhooks require the raw request body before express.json() parses it
app.use("/api/webhooks", express.raw({ type: "application/json" }), webhookRoutes);

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());
app.use(morgan("dev"));

// CSRF origin verification for state-changing requests
app.use((req: Request, res: Response, next: NextFunction) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    next();
    return;
  }

  const originHeader = normalizeOrigin(req.get("origin"));
  const refererHeader = req.get("referer");
  let refererOrigin = "";
  if (refererHeader) {
    try {
      refererOrigin = normalizeOrigin(new URL(refererHeader).origin);
    } catch {
      refererOrigin = "invalid";
    }
  }

  const candidateOrigin = originHeader || refererOrigin;
  if (candidateOrigin && !allowedOrigins.has(candidateOrigin)) {
    res.status(403).json({
      success: false,
      message: "Cross-origin request blocked",
    });
    return;
  }

  if (req.cookies?.token && !candidateOrigin && !req.is("application/json") && !req.is("multipart/form-data")) {
    res.status(403).json({
      success: false,
      message: "Invalid request origin",
    });
    return;
  }

  next();
});

// Lightweight health check endpoint for uptime monitoring (bypasses rate limiter)
app.get("/api/health", (_req: Request, res: Response) => {
  res.status(200).json({ ok: true, status: "healthy" });
});

app.use(
  "/api",
  createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 600,
    message: "Too many API requests, please try again later.",
  })
);


// Test Route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "📚 Book Store API is Running...",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/books", bookRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/addresses", addressRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/content", contentRoutes);
app.use("/api/membership", membershipRoutes);


// Error handler for multer/cloudinary, CORS, JSON parse, and unexpected errors
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error("Unhandled Error:", err);
  if (err && (err.name === "UnexpectedResponse" || err.http_code)) {
    return res.status(502).json({
      success: false,
      message: "Upstream media service error",
      http_code: err.http_code || 502,
    });
  }

  if (err && err.name === "MulterError") {
    return res.status(400).json({ success: false, message: err.message });
  }

  if (err && err.message === "Only image files (jpg, jpeg, png, webp) are allowed") {
    return res.status(400).json({ success: false, message: err.message });
  }

  if (err && err.message === "Origin is not allowed by CORS") {
    return res.status(403).json({ success: false, message: "Origin is not allowed by CORS" });
  }

  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({ success: false, message: "Invalid JSON payload" });
  }

  res.status(500).json({ success: false, message: "Internal server error" });
});

export default app;
