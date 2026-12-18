import { Router } from "express";
import { getAdminCounts, getAdminInventory, getAdminOrders, getAdminUsers, getDashboardOverview, getPerformanceAnalytics, updateOrderStatus, updateUserAccess } from "../controllers/adminController";
import { protect } from "../middleware/protect";
import { admin, adminOrApprovedStaff, requirePermission } from "../middleware/admin";
import { createBook, manageBookRemoval, updateBook } from "../controllers/bookController";
import upload from "../middleware/upload";
import { deleteContactMessage, getContactMessages, updateContactStatus, updateSiteContent } from "../controllers/contentController";
import { createCategory, deleteCategoryPermanently, getAdminCategories, updateCategory } from "../controllers/categoryController";
import { createDiaryCalendarBook, deleteDiaryCalendarBook, getAdminDiaryCalendarBooks, updateDiaryCalendarBook } from "../controllers/diaryCalendarController";
import {
  cancelAdminMembership,
  createSubscriptionPlan,
  deleteSubscriptionPlan,
  getAdminEmailLogs,
  getAdminMembershipById,
  getAdminMembershipDashboard,
  getAdminMemberships,
  getAdminSubscriptionPayments,
  getAdminSubscriptionPlans,
  getAdminSubscriptionSettings,
  runAdminExpiryJob,
  sendAdminTestEmail,
  updateAdminSubscriptionSettings,
  updateSubscriptionPlan,
} from "../controllers/adminMembershipController";

const router = Router();
router.use(protect);
router.use(adminOrApprovedStaff);
router.get("/overview", getDashboardOverview);
router.get("/performance", requirePermission("dashboard"), getPerformanceAnalytics);
router.get("/orders", requirePermission("orders"), getAdminOrders);
router.patch("/orders/:id/status", requirePermission("orders"), updateOrderStatus);
router.get("/inventory", requirePermission("products"), getAdminInventory);
router.get("/counts", getAdminCounts);
router.post("/products", requirePermission("products"), upload.array("images", 5), createBook);
router.put("/products/:id", requirePermission("products"), upload.array("images", 5), updateBook);
router.get("/users", admin, getAdminUsers);
router.patch("/users/:id/access", admin, updateUserAccess);
router.get("/contacts", admin, getContactMessages);
router.patch("/contacts/:id/status", admin, updateContactStatus);
router.delete("/contacts/:id", admin, deleteContactMessage);
router.put("/content", admin, upload.fields([{ name: "heroImage", maxCount: 1 }, { name: "heroSlides", maxCount: 10 }, { name: "ownerImage", maxCount: 1 }, { name: "signatureImage", maxCount: 1 }]), updateSiteContent);
router.delete("/products/:id", admin, manageBookRemoval);
router.get("/categories", admin, getAdminCategories);
router.post("/categories", admin, upload.single("image"), createCategory);
router.put("/categories/:id", admin, upload.single("image"), updateCategory);
router.delete("/categories/:id", admin, deleteCategoryPermanently);
router.get("/diary-calendar", admin, getAdminDiaryCalendarBooks);
router.post("/diary-calendar", admin, upload.array("images", 5), createDiaryCalendarBook);
router.put("/diary-calendar/:id", admin, upload.array("images", 5), updateDiaryCalendarBook);
router.delete("/diary-calendar/:id", admin, deleteDiaryCalendarBook);
router.get("/membership-dashboard", admin, getAdminMembershipDashboard);
router.get("/memberships", admin, getAdminMemberships);
router.get("/memberships/:id", admin, getAdminMembershipById);
router.patch("/memberships/:id/cancel", admin, cancelAdminMembership);
router.get("/subscription-plans", admin, getAdminSubscriptionPlans);
router.post("/subscription-plans", admin, createSubscriptionPlan);
router.put("/subscription-plans/:id", admin, updateSubscriptionPlan);
router.delete("/subscription-plans/:id", admin, deleteSubscriptionPlan);
router.get("/subscription-payments", admin, getAdminSubscriptionPayments);
router.get("/subscription-settings", admin, getAdminSubscriptionSettings);
router.put("/subscription-settings", admin, updateAdminSubscriptionSettings);
router.get("/membership-email-logs", admin, getAdminEmailLogs);
router.post("/membership-email-test", admin, sendAdminTestEmail);
router.post("/membership-run-expiry", admin, runAdminExpiryJob);
export default router;
