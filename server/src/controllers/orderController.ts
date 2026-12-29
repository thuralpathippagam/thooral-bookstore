import crypto from "crypto";
import CouponUsage from "../models/CouponUsage";
import Coupon from "../models/Coupon";
import { Response } from "express";
import mongoose from "mongoose";

import Order, { IOrder } from "../models/Order";
import User from "../models/User";
import Cart from "../models/Cart";
import Address from "../models/Address";
import { AuthRequest } from "../middleware/protect";
import razorpay from "../config/razorpay";
import Book from "../models/Book";
import { defaultFormat, formatPrice } from "../utils/bookPricing";
import { sendOrderConfirmationEmails } from "../services/emailService";
import { calculateMembershipDiscount } from "../services/membershipService";

export const createOrder = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Not authenticated",
      });
      return;
    }

    const { addressId, couponCode } = req.body;
    if (req.body.policiesAccepted !== true || req.body.policyVersion !== "2026-09-20") {
      res.status(400).json({ success: false, message: "Please read and accept the current purchase policies before payment." });
      return;
    }

    // 2. Get user's cart
    const cart = await Cart.findOne({
      user: req.user.id,
    }).populate("cartItems.book");

    if (cart) {
      const validItems = cart.cartItems.filter((item) => Boolean(item.book));
      if (validItems.length !== cart.cartItems.length) {
        cart.cartItems.splice(0, cart.cartItems.length, ...validItems);
        await cart.save();
      }
    }

    if (!cart || cart.cartItems.length === 0) {
      res.status(400).json({
        success: false,
        message: "Your cart is empty",
      });
      return;
    }

    const needsShipping = cart.cartItems.some((item) => (item.selectedFormat ?? defaultFormat(item.book as any)) === "physical");
    if (needsShipping && !mongoose.Types.ObjectId.isValid(addressId)) { res.status(400).json({ success: false, message: "Shipping address is required" }); return; }
    const address = needsShipping ? await Address.findOne({ _id: addressId, user: req.user.id }) : null;
    if (needsShipping && !address) { res.status(404).json({ success: false, message: "Address not found" }); return; }

    // 4. Calculate subtotal & prepare discount items
    let subtotal = 0;
    const discountItems: { bookId: string; categoryId?: string; lineTotal: number }[] = [];

    const orderItems = cart.cartItems.map((item) => {
      const book = item.book as any;

      if (!book) throw new Error("Your cart contains an unavailable book");
      // Legacy books created before isActive was introduced may not have the field.
      // Only an explicitly hidden book must be blocked from checkout.
      if (book.isUpcoming) throw new Error(`${book.title} is coming soon and is not available to buy yet`);
      if (book.isActive === false) throw new Error(`${book.title} is currently unavailable`);

      const selectedFormat = item.selectedFormat ?? defaultFormat(book);
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || (selectedFormat === "ebook" && item.quantity !== 1)) throw new Error("Invalid format quantity");
      if (
        selectedFormat !== "ebook" &&
        book.stock < item.quantity
      ) {
        throw new Error(
          `${book.title} does not have enough stock`
        );
      }

      const price = formatPrice(book, selectedFormat);
      const lineTotal = price * item.quantity;
      subtotal += lineTotal;
      discountItems.push({
        bookId: String(book._id),
        categoryId: book.category ? String(book.category) : undefined,
        lineTotal,
      });

      return {
        book: book._id,
        title: book.title,
        selectedFormat,
        quantity: item.quantity,
        price,
        image: book.images?.[0]?.url,
      };
    });

    let couponDiscount = 0;
    let appliedCoupon = null;

    if (couponCode) {
      if (typeof couponCode !== "string") {
        res.status(400).json({
          success: false,
          message: "Coupon code must be a string",
        });
        return;
      }

      const normalizedCode = couponCode.trim().toUpperCase();

      const coupon = await Coupon.findOne({
        code: normalizedCode,
        isActive: true,
      });

      if (!coupon) {
        res.status(400).json({
          success: false,
          message: "Invalid coupon",
        });
        return;
      }

      // Check expiry
      if (coupon.expiresAt <= new Date()) {
        res.status(400).json({
          success: false,
          message: "Coupon has expired",
        });
        return;
      }

      // Check total usage limit
      if (coupon.usageLimit !== undefined) {
        const totalUsageCount = await CouponUsage.countDocuments({
          coupon: coupon._id,
        });
        if (coupon.usedCount >= coupon.usageLimit || totalUsageCount >= coupon.usageLimit) {
          res.status(400).json({
            success: false,
            message: "Coupon usage limit reached",
          });
          return;
        }
      }

      // Check minimum order amount
      if (subtotal < coupon.minimumOrderAmount) {
        res.status(400).json({
          success: false,
          message: `Minimum order amount is ₹${coupon.minimumOrderAmount}`,
        });
        return;
      }

      // Check user's previous usage
      const userUsageCount = await CouponUsage.countDocuments({
        coupon: coupon._id,
        user: req.user.id,
      });

      if (userUsageCount >= coupon.perUserLimit) {
        res.status(400).json({
          success: false,
          message: "You have already used this coupon",
        });
        return;
      }

      // Calculate coupon discount
      if (coupon.discountType === "percentage") {
        couponDiscount = (subtotal * coupon.discountValue) / 100;

        if (
          coupon.maximumDiscountAmount !== undefined &&
          couponDiscount > coupon.maximumDiscountAmount
        ) {
          couponDiscount = coupon.maximumDiscountAmount;
        }
      } else {
        couponDiscount = coupon.discountValue;
      }

      appliedCoupon = coupon;
    }

    // 4b. Membership discount calculation (backend-authoritative)
    const membershipEval = await calculateMembershipDiscount({
      userId: req.user.id,
      items: discountItems,
    });

    let membershipDiscount = membershipEval.membershipDiscount;
    let membershipId: string | undefined = membershipEval.membershipId;

    if (!membershipEval.allowCouponStacking && couponDiscount > 0 && membershipDiscount > 0) {
      if (membershipDiscount > couponDiscount) {
        couponDiscount = 0;
        appliedCoupon = null;
      } else {
        membershipDiscount = 0;
        membershipId = undefined;
      }
    }

    // Keep at least ₹1 payable if shipping is 0 so gateway order creation succeeds
    const maxAllowedDiscount = (!needsShipping || subtotal >= 1000) ? Math.max(0, subtotal - 1) : subtotal;
    let discount = couponDiscount + membershipDiscount;
    if (discount > maxAllowedDiscount) {
      const ratio = maxAllowedDiscount / discount;
      couponDiscount = Math.floor(couponDiscount * ratio * 100) / 100;
      membershipDiscount = Math.max(0, Math.round((maxAllowedDiscount - couponDiscount) * 100) / 100);
      discount = couponDiscount + membershipDiscount;
    }

    const discountSource: "none" | "coupon" | "membership" | "combined" =
      couponDiscount > 0 && membershipDiscount > 0
        ? "combined"
        : membershipDiscount > 0
          ? "membership"
          : couponDiscount > 0
            ? "coupon"
            : "none";

    // 5. Shipping
    const shippingFee = !needsShipping || subtotal >= 1000 ? 0 : 50;

    // 6. Final amount
    const totalAmount = Math.max(0, Math.round((subtotal - discount + shippingFee) * 100) / 100);

    if (totalAmount <= 0) {
      res.status(400).json({
        success: false,
        message: "Invalid order amount",
      });
      return;
    }

    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      res.status(503).json({
        success: false,
        message: "Payment gateway is not configured",
      });
      return;
    }

    // 7. Reuse an existing unpaid pending draft order for this user or create a new one
    const orderPayload = {
      policyAcceptance: { version: "2026-09-20", acceptedAt: new Date() },
      user: req.user.id,
      items: orderItems,
      shippingAddress: address ? {
        fullName: address.fullName,
        phone: address.phone,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        country: address.country,
      } : undefined,
      coupon: appliedCoupon?._id,
      subtotal,
      discount,
      membershipDiscount,
      membershipId: membershipId ? new mongoose.Types.ObjectId(membershipId) : undefined,
      discountSource,
      shippingFee,
      totalAmount,
      paymentMethod: "razorpay" as const,
      paymentStatus: "pending" as const,
      orderStatus: "pending" as const,
    };

    let order =
      mongoose.connection.readyState === 1
        ? await Order.findOneAndUpdate(
            {
              user: req.user.id,
              paymentStatus: "pending",
              orderStatus: "pending",
              $or: [{ razorpayPaymentId: { $exists: false } }, { razorpayPaymentId: null }, { razorpayPaymentId: "" }],
            },
            { $set: orderPayload },
            { returnDocument: "after", sort: { createdAt: -1 } }
          )
        : null;

    const createdNewOrder = !order;
    if (!order) {
      order = await Order.create(orderPayload);
    }

    let razorpayOrder;

    try {
      razorpayOrder = await razorpay.orders.create({
        amount: Math.round(totalAmount * 100),
        currency: "INR",
        receipt: order._id.toString(),
        notes: { userId: req.user.id },
      });
    } catch (paymentError) {
      if (createdNewOrder) {
        await Order.findByIdAndDelete(order._id);
      }
      throw paymentError;
    }

    order.razorpayOrderId = razorpayOrder.id;
    await order.save();

    res.status(201).json({
      success: true,
      order: {
        id: order._id,
        subtotal: order.subtotal,
        discount: order.discount,
        membershipDiscount: order.membershipDiscount,
        discountSource: order.discountSource,
        shippingFee: order.shippingFee,
        totalAmount: order.totalAmount,
      },
      razorpay: {
        key: process.env.RAZORPAY_KEY_ID,
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
      },
    });
  } catch (error) {
    console.error("Create Order Error:", error);

    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Internal server error",
    });
  }
};

export interface FinalizeBookOrderResult {
  status: "paid" | "already_paid" | "in_progress" | "not_found";
  order: IOrder | null;
  emailWarning?: string;
}

export const finalizeBookOrderPayment = async ({
  order,
  razorpayOrderId,
  razorpayPaymentId,
  customer,
}: {
  order?: IOrder | null;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  customer?: { name?: string; email?: string; phone?: string };
}): Promise<FinalizeBookOrderResult> => {
  const targetOrder = order ?? (await Order.findOne({ razorpayOrderId }));
  if (!targetOrder) {
    return { status: "not_found", order: null };
  }

  // Prevent duplicate processing
  if (targetOrder.paymentStatus === "paid") {
    return { status: "already_paid", order: targetOrder };
  }

  // Atomically claim finalization so duplicate callbacks/webhooks cannot deduct
  // stock twice. Compensation keeps standalone MongoDB deployments safe.
  const claimedOrder = await Order.findOneAndUpdate(
    { _id: targetOrder._id, paymentStatus: { $in: ["pending", "failed"] } },
    { $set: { paymentStatus: "processing", razorpayPaymentId } },
    { returnDocument: "after" }
  );

  if (!claimedOrder) {
    const currentOrder = await Order.findById(targetOrder._id);
    if (currentOrder?.paymentStatus === "paid") {
      return { status: "already_paid", order: currentOrder };
    }
    return { status: "in_progress", order: currentOrder };
  }

  const deductedItems: { bookId: mongoose.Types.ObjectId; quantity: number }[] = [];
  let couponUsageCreated = false;
  let couponCountIncremented = false;

  try {
    for (const item of claimedOrder.items) {
      const book = await Book.findById(item.book);
      if (!book) throw new Error(`Book not found: ${item.title}`);
      if ((item.selectedFormat ?? defaultFormat(book)) === "ebook") continue;

      const stockUpdate = await Book.updateOne(
        { _id: book._id, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } }
      );
      if (stockUpdate.modifiedCount !== 1) throw new Error(`Not enough stock for ${book.title}`);
      deductedItems.push({ bookId: book._id, quantity: item.quantity });
    }

    if (claimedOrder.coupon) {
      await CouponUsage.create({
        coupon: claimedOrder.coupon,
        user: claimedOrder.user,
        order: claimedOrder._id,
      });
      couponUsageCreated = true;
      await Coupon.findByIdAndUpdate(claimedOrder.coupon, { $inc: { usedCount: 1 } });
      couponCountIncremented = true;
    }

    claimedOrder.paymentStatus = "paid";
    claimedOrder.orderStatus = "confirmed";
    claimedOrder.paidAt = new Date();
    await claimedOrder.save();
    await Cart.findOneAndUpdate({ user: claimedOrder.user }, { $set: { cartItems: [] } });
  } catch (finalizationError) {
    await Promise.all(
      deductedItems.map((item) => Book.updateOne({ _id: item.bookId }, { $inc: { stock: item.quantity } }))
    );
    if (couponUsageCreated) await CouponUsage.deleteOne({ order: claimedOrder._id });
    if (couponCountIncremented && claimedOrder.coupon) {
      await Coupon.findByIdAndUpdate(claimedOrder.coupon, { $inc: { usedCount: -1 } });
    }

    let failedPaymentStatus: "failed" | "refunded" = "failed";
    try {
      await razorpay.payments.refund(razorpayPaymentId, {
        amount: Math.round(claimedOrder.totalAmount * 100),
        notes: { reason: "Order finalization failed" },
      });
      failedPaymentStatus = "refunded";
    } catch (refundError) {
      console.error("Automatic Refund Error:", refundError);
    }

    await Order.findByIdAndUpdate(claimedOrder._id, {
      $set: { paymentStatus: failedPaymentStatus },
    });
    throw finalizationError;
  }

  const verifiedOrder = await Order.findById(targetOrder._id);

  let emailWarning: string | undefined;
  if (verifiedOrder) {
    try {
      let customerName = customer?.name;
      let customerEmail = customer?.email;
      let customerPhone = customer?.phone;

      if (!customerEmail) {
        const userDoc = await User.findById(verifiedOrder.user)
          .select("name email phone")
          .lean();
        customerName = customerName || userDoc?.name || verifiedOrder.shippingAddress?.fullName || "Customer";
        customerEmail = userDoc?.email;
        customerPhone = customerPhone || userDoc?.phone || verifiedOrder.shippingAddress?.phone;
      }

      if (customerEmail) {
        await sendOrderConfirmationEmails({
          id: verifiedOrder._id.toString(),
          customerName: customerName || "Customer",
          customerEmail,
          customerPhone: customerPhone || "",
          items: verifiedOrder.items.map((item) => ({
            title: item.title,
            selectedFormat: item.selectedFormat,
            quantity: item.quantity,
            price: item.price,
          })),
          subtotal: verifiedOrder.subtotal,
          discount: verifiedOrder.discount,
          shippingFee: verifiedOrder.shippingFee,
          totalAmount: verifiedOrder.totalAmount,
          shippingAddress: verifiedOrder.shippingAddress,
        });
      }
    } catch (emailError) {
      console.error("Order confirmation email failed:", emailError);
      emailWarning =
        "Payment succeeded, but one or more confirmation emails could not be delivered. Please contact support if you do not receive your receipt.";
    }
  }

  return { status: "paid", order: verifiedOrder, emailWarning };
};

export const markBookOrderPaymentFailed = async ({
  razorpayOrderId,
  razorpayPaymentId,
}: {
  razorpayOrderId: string;
  razorpayPaymentId?: string;
}): Promise<boolean> => {
  const updated = await Order.findOneAndUpdate(
    { razorpayOrderId, paymentStatus: "pending" },
    {
      $set: {
        paymentStatus: "failed",
        ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
      },
    },
    { returnDocument: "after" }
  );
  return Boolean(updated);
};

export const markBookOrderPaymentRefunded = async ({
  razorpayOrderId,
  razorpayPaymentId,
}: {
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
}): Promise<boolean> => {
  const filter: Record<string, unknown> = { paymentStatus: "paid" };
  if (razorpayPaymentId) {
    filter.razorpayPaymentId = razorpayPaymentId;
  } else if (razorpayOrderId) {
    filter.razorpayOrderId = razorpayOrderId;
  } else {
    return false;
  }

  const updated = await Order.findOneAndUpdate(
    filter,
    { $set: { paymentStatus: "refunded" } },
    { returnDocument: "after" }
  );
  return Boolean(updated);
};

export const verifyPayment = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Not authenticated",
      });
      return;
    }

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    // 1. Check required payment details
    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      res.status(400).json({
        success: false,
        message: "Payment details are required",
      });
      return;
    }

    // 2. Find the order
    const order = await Order.findOne({
      razorpayOrderId: razorpay_order_id,
      user: req.user.id,
    });

    if (!order) {
      res.status(404).json({
        success: false,
        message: "Order not found",
      });
      return;
    }

    // 3. Create signature
    const generatedSignature = crypto
      .createHmac(
        "sha256",
        process.env.RAZORPAY_KEY_SECRET!
      )
      .update(
        `${razorpay_order_id}|${razorpay_payment_id}`
      )
      .digest("hex");

    // 4. Compare signatures
    const expectedSignature = Buffer.from(generatedSignature, "hex");
    const receivedSignature = Buffer.from(String(razorpay_signature), "hex");
    const signatureMatches =
      expectedSignature.length === receivedSignature.length &&
      crypto.timingSafeEqual(expectedSignature, receivedSignature);

    if (!signatureMatches) {
      order.paymentStatus = "failed";

      await order.save();

      res.status(400).json({
        success: false,
        message: "Payment verification failed",
      });

      return;
    }

    // 5. Finalize order atomically (shared with Razorpay webhook)
    const result = await finalizeBookOrderPayment({
      order,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      customer: {
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
      },
    });

    if (result.status === "already_paid") {
      res.status(200).json({
        success: true,
        message: "Payment already verified",
        order: result.order,
      });
      return;
    }

    if (result.status === "in_progress") {
      res.status(409).json({
        success: false,
        message: "Payment verification is already in progress",
        order: result.order,
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      order: result.order,
      ...(result.emailWarning ? { emailWarning: result.emailWarning } : {}),
    });
  } catch (error) {
    console.error("Verify Payment Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export const getMyOrders = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Not authenticated",
      });
      return;
    }

    const orders = await Order.find({
      user: req.user.id,
    })
      .populate(
        "items.book",
        "title images author slug"
      )
      .sort({
        createdAt: -1,
      });

    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get My Orders Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


export const getMyOrderById = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Not authenticated",
      });
      return;
    }

    const { id } = req.params;

    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({
        success: false,
        message: "Invalid order ID",
      });
      return;
    }

    const order = await Order.findOne({
      _id: id,
      user: req.user.id,
    }).populate(
      "items.book",
      "title images author slug"
    );

    if (!order) {
      res.status(404).json({
        success: false,
        message: "Order not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    console.error("Get Order Error:", error);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
