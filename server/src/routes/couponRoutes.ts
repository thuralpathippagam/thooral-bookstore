import express from "express";

import {
  createCoupon,
  getCoupons,
  getCouponById,
  updateCoupon,
  deleteCoupon,
  applyCoupon,
} from "../controllers/couponController";

import { protect } from "../middleware/protect";
import { admin } from "../middleware/admin";
import { createRateLimiter } from "../middleware/rateLimit";

const router = express.Router();

const couponApplyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many coupon attempts. Please try again in a few minutes.",
});

// ===============================
// ADMIN
// ===============================

router.post(
  "/",
  protect,
  admin,
  createCoupon
);

router.get(
  "/",
  protect,
  admin,
  getCoupons
);

router.get(
  "/:id",
  protect,
  admin,
  getCouponById
);

router.put(
  "/:id",
  protect,
  admin,
  updateCoupon
);

router.delete(
  "/:id",
  protect,
  admin,
  deleteCoupon
);

// ===============================
// USER
// ===============================

router.post(
  "/apply",
  protect,
  couponApplyLimiter,
  applyCoupon
);

export default router;