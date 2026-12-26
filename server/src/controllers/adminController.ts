import { Response } from "express";
import mongoose from "mongoose";
import { AuthRequest } from "../middleware/protect";
import Book from "../models/Book";
import { serializeBookImages } from "../utils/bookImages";
import Category from "../models/Category";
import Coupon from "../models/Coupon";
import CouponUsage from "../models/CouponUsage";
import Order from "../models/Order";
import User from "../models/User";

const orderStatuses = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"] as const;

export const getDashboardOverview = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const isAdmin = req.user?.role === "admin";
    const canViewDashboard = isAdmin || Boolean(req.user?.permissions.includes("dashboard"));
    const canViewOrders = isAdmin || Boolean(req.user?.permissions.includes("orders"));
    const canViewProducts = isAdmin || Boolean(req.user?.permissions.includes("products"));
    const canViewCustomers = isAdmin || Boolean(req.user?.permissions.includes("customers"));

    const [bookCount, activeBookCount, categoryCount, customerCount, orderCount, lowStockCount, revenueResult, recentOrders, statusBreakdown] = await Promise.all([
      canViewProducts || canViewDashboard ? Book.countDocuments() : Promise.resolve(0),
      canViewProducts || canViewDashboard ? Book.countDocuments({ isActive: true }) : Promise.resolve(0),
      canViewProducts || canViewDashboard ? Category.countDocuments({ isActive: true }) : Promise.resolve(0),
      canViewCustomers || canViewDashboard ? User.countDocuments({ role: "user" }) : Promise.resolve(0),
      canViewOrders || canViewDashboard
        ? Order.countDocuments({ $or: [{ paymentStatus: "paid" }, { orderStatus: { $ne: "pending" } }] })
        : Promise.resolve(0),
      canViewProducts || canViewDashboard
        ? Book.countDocuments({ isActive: true, bookType: { $ne: "ebook" }, stock: { $lte: 5 } })
        : Promise.resolve(0),
      canViewDashboard
        ? Order.aggregate([{ $match: { paymentStatus: "paid" } }, { $group: { _id: null, total: { $sum: "$totalAmount" } } }])
        : Promise.resolve([]),
      canViewOrders
        ? Order.find().populate("user", "name email phone").sort({ createdAt: -1 }).limit(6)
        : Promise.resolve([]),
      canViewOrders || canViewDashboard
        ? Order.aggregate([
            { $match: { $or: [{ paymentStatus: "paid" }, { orderStatus: { $ne: "pending" } }] } },
            { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
          ])
        : Promise.resolve([]),
    ]);

    res.status(200).json({
      success: true,
      overview: {
        bookCount, activeBookCount, categoryCount, customerCount, orderCount, lowStockCount,
        revenue: revenueResult[0]?.total || 0,
        statusBreakdown: Object.fromEntries(statusBreakdown.map((item) => [item._id, item.count])),
      },
      recentOrders,
    });
  } catch (error) {
    console.error("Admin Overview Error:", error);
    res.status(500).json({ success: false, message: "Unable to load dashboard overview" });
  }
};

export const getAdminOrders = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const filter: Record<string, unknown> = {};
    if (typeof req.query.status === "string" && orderStatuses.includes(req.query.status as typeof orderStatuses[number])) {
      filter.orderStatus = req.query.status;
    }
    const [orders, total] = await Promise.all([
      Order.find(filter).populate("user", "name email phone").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Order.countDocuments(filter),
    ]);
    res.status(200).json({ success: true, orders, total, page, pages: Math.ceil(total / limit) });
  } catch (error) {
    console.error("Admin Orders Error:", error);
    res.status(500).json({ success: false, message: "Unable to load orders" });
  }
};

export const updateOrderStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid order ID" }); return;
    }
    if (!orderStatuses.includes(status)) {
      res.status(400).json({ success: false, message: "Invalid order status" }); return;
    }
    const order = await Order.findById(id);
    if (!order) { res.status(404).json({ success: false, message: "Order not found" }); return; }
    if (order.orderStatus === "cancelled" || order.orderStatus === "delivered") {
      res.status(409).json({ success: false, message: "Completed or cancelled orders cannot be changed" }); return;
    }
    if (status !== "cancelled" && status !== "pending" && order.paymentStatus !== "paid") {
      res.status(400).json({ success: false, message: "Cannot fulfil or complete an unpaid order" });
      return;
    }

    if (status === "cancelled" && order.paymentStatus === "paid") {
      for (const item of order.items) {
        if (item.selectedFormat !== "ebook") {
          await Book.updateOne(
            { _id: item.book },
            { $inc: { stock: item.quantity } }
          );
        }
      }
      if (order.coupon) {
        await CouponUsage.deleteOne({ order: order._id });
        await Coupon.updateOne(
          { _id: order.coupon, usedCount: { $gt: 0 } },
          { $inc: { usedCount: -1 } }
        );
      }
    }

    order.orderStatus = status;
    await order.save();
    res.status(200).json({ success: true, message: "Order status updated", order });
  } catch (error) {
    console.error("Update Order Status Error:", error);
    res.status(500).json({ success: false, message: "Unable to update order status" });
  }
};

export const getAdminInventory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 500, 1), 1000);
    const books = await Book.find({ isDiaryCalendar: { $ne: true } })
      .populate("category", "name")
      .sort({ stock: 1, createdAt: -1 })
      .limit(limit);
    res.status(200).json({ success: true, books: books.map(serializeBookImages) });
  } catch (error) {
    console.error("Admin Inventory Error:", error);
    res.status(500).json({ success: false, message: "Unable to load inventory" });
  }
};

export const getAdminCounts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const isAdmin = req.user?.role === "admin";
    const canViewProducts = isAdmin || Boolean(req.user?.permissions.includes("products"));
    const [coupons, categories] = await Promise.all([
      isAdmin ? Coupon.countDocuments() : Promise.resolve(0),
      canViewProducts ? Category.countDocuments() : Promise.resolve(0),
    ]);
    res.status(200).json({ success: true, coupons, categories });
  } catch (error) {
    console.error("Admin Counts Error:", error);
    res.status(500).json({ success: false, message: "Unable to load counts" });
  }
};

export const getPerformanceAnalytics = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const since = new Date();
    since.setDate(since.getDate() - 29);
    since.setHours(0, 0, 0, 0);
    const [daily, topProducts, averageResult, paidOrders, failedOrders] = await Promise.all([
      Order.aggregate([
        { $match: { paymentStatus: "paid", paidAt: { $gte: since } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$paidAt" } }, revenue: { $sum: "$totalAmount" }, orders: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Order.aggregate([
        { $match: { paymentStatus: "paid" } }, { $unwind: "$items" },
        { $group: { _id: "$items.book", title: { $first: "$items.title" }, units: { $sum: "$items.quantity" }, revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } } } },
        { $sort: { revenue: -1 } }, { $limit: 5 },
      ]),
      Order.aggregate([{ $match: { paymentStatus: "paid" } }, { $group: { _id: null, average: { $avg: "$totalAmount" } } }]),
      Order.countDocuments({ paymentStatus: "paid" }),
      Order.countDocuments({ paymentStatus: "failed" }),
    ]);
    res.status(200).json({ success: true, analytics: { daily, topProducts, averageOrderValue: averageResult[0]?.average || 0, paidOrders, failedOrders } });
  } catch (error) {
    console.error("Performance Analytics Error:", error);
    res.status(500).json({ success: false, message: "Unable to load performance analytics" });
  }
};

export const getAdminUsers = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const users = await User.find().select("name email phone role staffApproval permissions subscription isEmailVerified createdAt").sort({ createdAt: -1 }).limit(1000);
    res.status(200).json({ success: true, users });
  } catch (error) {
    console.error("Admin Users Error:", error);
    res.status(500).json({ success: false, message: "Unable to load users" });
  }
};

export const updateUserAccess = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { role, staffApproval, permissions } = req.body;
    if (typeof id !== "string" || !mongoose.Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid user ID" }); return;
    }
    if (id === req.user?.id) {
      res.status(400).json({ success: false, message: "You cannot change your own access" }); return;
    }
    const user = await User.findById(id);
    if (!user) { res.status(404).json({ success: false, message: "User not found" }); return; }
    if (role !== undefined) {
      if (!["user", "staff", "admin"].includes(role)) { res.status(400).json({ success: false, message: "Invalid role" }); return; }
      user.role = role;
    }
    if (staffApproval !== undefined) {
      if (!["pending", "approved", "rejected"].includes(staffApproval)) { res.status(400).json({ success: false, message: "Invalid approval state" }); return; }
      user.staffApproval = staffApproval;
    }
    if (permissions !== undefined) {
      const allowed = ["dashboard", "products", "orders", "customers"];
      if (!Array.isArray(permissions) || permissions.some((permission) => !allowed.includes(permission))) {
        res.status(400).json({ success: false, message: "Invalid permissions" }); return;
      }
      user.permissions = permissions;
    }
    if (user.role !== "staff") { user.permissions = []; }
    await user.save();
    res.status(200).json({ success: true, message: "User access updated", user: { id: user._id, name: user.name, email: user.email, role: user.role, staffApproval: user.staffApproval, permissions: user.permissions } });
  } catch (error) {
    console.error("Update User Access Error:", error);
    res.status(500).json({ success: false, message: "Unable to update user access" });
  }
};
