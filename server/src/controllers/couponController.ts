import { Request, Response } from "express";
import mongoose from "mongoose";
import Coupon from "../models/Coupon";
import CouponUsage from "../models/CouponUsage";

declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

// ===============================
// ADMIN - CREATE COUPON
// ===============================
export const createCoupon = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const {
      code,
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscount,
      usageLimit,
      perUserLimit,
      expiresAt,
      isActive,
    } = req.body;

    if (
      !code ||
      !String(code).trim() ||
      !discountType ||
      discountValue === undefined ||
      !expiresAt
    ) {
      res.status(400).json({
        success: false,
        message: "Code, discount type, discount value and expiry date are required",
      });
      return;
    }

    if (!["percentage", "fixed"].includes(discountType)) {
      res.status(400).json({
        success: false,
        message: "Invalid discount type",
      });
      return;
    }

    const parsedDiscountValue = Number(discountValue);
    if (!Number.isFinite(parsedDiscountValue) || parsedDiscountValue <= 0 || (discountType === "percentage" && parsedDiscountValue > 100)) {
      res.status(400).json({
        success: false,
        message: discountType === "percentage" ? "Percentage discount must be between 1 and 100" : "Discount value must be greater than 0",
      });
      return;
    }

    const parsedExpiresAt = new Date(expiresAt);
    if (Number.isNaN(parsedExpiresAt.getTime())) {
      res.status(400).json({
        success: false,
        message: "Invalid expiry date",
      });
      return;
    }

    const normalizedCode = String(code).trim().toUpperCase();
    const existingCoupon = await Coupon.findOne({
      code: normalizedCode,
    });

    if (existingCoupon) {
      res.status(400).json({
        success: false,
        message: "Coupon already exists",
      });
      return;
    }

    const coupon = await Coupon.create({
      code: normalizedCode,
      discountType,
      discountValue: parsedDiscountValue,
      minimumOrderAmount: Number(minOrderAmount) || 0,
      maximumDiscountAmount: maxDiscount !== undefined && maxDiscount !== null && maxDiscount !== "" ? Number(maxDiscount) : undefined,
      usageLimit: usageLimit !== undefined && usageLimit !== null && usageLimit !== "" ? Number(usageLimit) : undefined,
      perUserLimit: Number(perUserLimit) || 1,
      expiresAt: parsedExpiresAt,
      isActive: isActive ?? true,
    });

    res.status(201).json({
      success: true,
      message: "Coupon created successfully",
      coupon,
    });
  } catch (error) {
    console.error("Create coupon error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create coupon",
    });
  }
};

// ===============================
// GET ALL COUPONS - ADMIN
// ===============================
export const getCoupons = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const coupons = await Coupon.find().sort({
      createdAt: -1,
    });

    res.status(200).json({
      success: true,
      coupons,
    });
  } catch (error) {
    console.error("Get coupons error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch coupons",
    });
  }
};

// ===============================
// GET SINGLE COUPON
// ===============================
export const getCouponById = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;

    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid coupon ID",
      });
      return;
    }

    const coupon = await Coupon.findById(id);

    if (!coupon) {
      res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      coupon,
    });
  } catch (error) {
    console.error("Get coupon error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch coupon",
    });
  }
};

// ===============================
// ADMIN - UPDATE COUPON
// ===============================
export const updateCoupon = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;

    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid coupon ID",
      });
      return;
    }

    const coupon = await Coupon.findById(id);

    if (!coupon) {
      res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
      return;
    }

    const {
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscount,
      usageLimit,
      perUserLimit,
      expiresAt,
      isActive,
    } = req.body;

    if (discountType !== undefined) {
      if (!["percentage", "fixed"].includes(discountType)) {
        res.status(400).json({ success: false, message: "Invalid discount type" });
        return;
      }
      coupon.discountType = discountType;
    }

    if (discountValue !== undefined) {
      const parsedVal = Number(discountValue);
      if (!Number.isFinite(parsedVal) || parsedVal <= 0 || (coupon.discountType === "percentage" && parsedVal > 100)) {
        res.status(400).json({
          success: false,
          message: coupon.discountType === "percentage" ? "Percentage discount must be between 1 and 100" : "Discount value must be greater than 0",
        });
        return;
      }
      coupon.discountValue = parsedVal;
    }

    if (minOrderAmount !== undefined) {
      coupon.minimumOrderAmount = Number(minOrderAmount) || 0;
    }

    if (maxDiscount !== undefined) {
      coupon.maximumDiscountAmount = maxDiscount === null || maxDiscount === "" ? undefined : Number(maxDiscount);
    }

    if (usageLimit !== undefined) {
      coupon.usageLimit = usageLimit === null || usageLimit === "" ? undefined : Number(usageLimit);
    }

    if (perUserLimit !== undefined) {
      coupon.perUserLimit = Math.max(1, Number(perUserLimit) || 1);
    }

    if (expiresAt !== undefined) {
      const parsedExpiresAt = new Date(expiresAt);
      if (Number.isNaN(parsedExpiresAt.getTime())) {
        res.status(400).json({ success: false, message: "Invalid expiry date" });
        return;
      }
      coupon.expiresAt = parsedExpiresAt;
    }

    if (isActive !== undefined) {
      coupon.isActive = Boolean(isActive);
    }

    await coupon.save();

    res.status(200).json({
      success: true,
      message: "Coupon updated successfully",
      coupon,
    });
  } catch (error) {
    console.error("Update coupon error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update coupon",
    });
  }
};

// ===============================
// ADMIN - DELETE COUPON
// ===============================
export const deleteCoupon = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;

    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid coupon ID",
      });
      return;
    }

    const coupon = await Coupon.findByIdAndDelete(id);

    if (!coupon) {
      res.status(404).json({
        success: false,
        message: "Coupon not found",
      });
      return;
    }

    // Optional: remove usage records
    await CouponUsage.deleteMany({
      coupon: id,
    });

    res.status(200).json({
      success: true,
      message: "Coupon deleted successfully",
    });
  } catch (error) {
    console.error("Delete coupon error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete coupon",
    });
  }
};

// ===============================
// USER - APPLY / VALIDATE COUPON
// ===============================
export const applyCoupon = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { code, orderAmount } = req.body;

    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required",
      });
      return;
    }

    if (!code || orderAmount === undefined) {
      res.status(400).json({
        success: false,
        message: "Coupon code and order amount are required",
      });
      return;
    }

    const coupon = await Coupon.findOne({
      code: String(code).trim().toUpperCase(),
      isActive: true,
    });

    if (!coupon) {
      res.status(404).json({
        success: false,
        message: "Invalid or inactive coupon",
      });
      return;
    }

    // Check expiry
    if (
      coupon.expiresAt &&
      new Date(coupon.expiresAt) < new Date()
    ) {
      res.status(400).json({
        success: false,
        message: "Coupon has expired",
      });
      return;
    }

    // Minimum order amount
    if (
      coupon.minimumOrderAmount !== undefined &&
      orderAmount < coupon.minimumOrderAmount
    ) {
      res.status(400).json({
        success: false,
        message: `Minimum order amount is ₹${coupon.minimumOrderAmount}`,
      });
      return;
    }

    // Total usage limit
    if (coupon.usageLimit !== undefined) {
      const totalUsage = await CouponUsage.countDocuments({
        coupon: coupon._id,
      });

      if (coupon.usedCount >= coupon.usageLimit || totalUsage >= coupon.usageLimit) {
        res.status(400).json({
          success: false,
          message: "Coupon usage limit reached",
        });
        return;
      }
    }

    // Per-user usage
    const userUsage = await CouponUsage.countDocuments({
      coupon: coupon._id,
      user: userId,
    });

    if (
      coupon.perUserLimit !== undefined &&
      userUsage >= coupon.perUserLimit
    ) {
      res.status(400).json({
        success: false,
        message: "You have already used this coupon",
      });
      return;
    }

    // Calculate discount
    let discount = 0;

    if (coupon.discountType === "percentage") {
      discount =
        (orderAmount * coupon.discountValue) / 100;

      if (
        coupon.maximumDiscountAmount !== undefined &&
        discount > coupon.maximumDiscountAmount
      ) {
        discount = coupon.maximumDiscountAmount;
      }
    } else if (coupon.discountType === "fixed") {
      discount = coupon.discountValue;
    }

    // Keep at least ₹1 payable so gateway order creation always succeeds
    discount = Math.min(discount, Math.max(0, orderAmount - 1));

    const finalAmount = orderAmount - discount;

    res.status(200).json({
      success: true,
      message: "Coupon applied successfully",
      coupon: {
        id: coupon._id,
        code: coupon.code,
      },
      orderAmount,
      discount,
      finalAmount,
    });
  } catch (error) {
    console.error("Apply coupon error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to apply coupon",
    });
  }
};
