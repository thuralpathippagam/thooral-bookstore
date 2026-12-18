import PolicyPage from "../pages/customer/PolicyPage";
import {
  Link as RouterLink,
  Navigate,
  Routes,
  Route,
} from "react-router-dom";
import { Box, Button, Container, Stack, Typography } from "@mui/material";

import MainLayout from "../layouts/MainLayout";
import AuthLayout from "../layouts/AuthLayout";

import Login from "../pages/auth/login";
import Home from "../pages/customer/Home";
import Books from "../pages/customer/Books";
import BookDetails from "../pages/customer/BookDetails";
import Cart from "../pages/customer/Cart";
import CheckoutAuthGate from "../pages/customer/CheckoutAuthGate";
import AdminRoute from "./AdminRoute";
import AdminLayout from "../layouts/AdminLayout";
import Dashboard from "../pages/admin/Dashboard";
import Register from "../pages/auth/Register";
import Categories from "../pages/customer/Categories";
import About from "../pages/customer/About";
import Contact from "../pages/customer/Contact";
import ForgotPassword from "../pages/auth/ForgotPassword";
import VerifyEmail from "../pages/auth/VerifyEmail";
import ChangePassword from "../pages/customer/ChangePassword";
import ProtectedRoute from "./ProtectedRoute";
import Profile from "../pages/customer/Profile";
import DiaryCalendar from "../pages/customer/DiaryCalendar";
import Membership from "../pages/customer/Membership";

const NotFoundPage = () => (
  <Container maxWidth="sm" sx={{ py: { xs: 8, md: 12 }, textAlign: "center" }}>
    <Typography component="h1" sx={{ fontSize: { xs: 36, md: 48 }, fontWeight: 900, color: "primary.dark", mb: 1 }}>
      404
    </Typography>
    <Typography variant="h5" sx={{ fontWeight: 800, mb: 1.5 }}>
      பக்கம் கிடைக்கவில்லை
    </Typography>
    <Typography color="text.secondary" sx={{ mb: 4 }}>
      நீங்கள் தேடும் பக்கம் மாற்றப்பட்டிருக்கலாம் அல்லது இல்லாமல் இருக்கலாம்.
    </Typography>
    <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "center" }}>
      <Button component={RouterLink} to="/" variant="contained">
        முகப்புப் பக்கத்திற்குச் செல்க
      </Button>
      <Button component={RouterLink} to="/books" variant="outlined">
        நூல்களைப் பார்க்க
      </Button>
    </Stack>
  </Container>
);

const AppRoutes = () => {
  return (
    <Routes>
      {/* Customer Website */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/books" element={<Books />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/diary-calendar" element={<DiaryCalendar />} />
        <Route path="/diary-calendar/:slug" element={<BookDetails />} />
        <Route path="/membership" element={<Membership />} />
        <Route path="/terms" element={<PolicyPage policy="terms" />} />
        <Route path="/privacy" element={<PolicyPage policy="privacy" />} />
        <Route path="/shipping-policy" element={<Navigate to="/terms#shipping" replace />} />
        <Route path="/refund-policy" element={<Navigate to="/terms#refund" replace />} />
        <Route path="/digital-policy" element={<Navigate to="/terms#digital" replace />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<CheckoutAuthGate />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
          <Route path="/change-password" element={<ChangePassword />} />
        </Route>
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/books/:slug" element={<BookDetails />} />
        <Route path="/books/:id/:legacyTitle" element={<BookDetails />} />
        <Route path="*" element={<Box component="section"><NotFoundPage /></Box>} />
      </Route>

      <Route element={<AdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin" element={<Dashboard />} />
        </Route>
      </Route>

      {/* Authentication */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/verify-email/:token" element={<VerifyEmail />} />
      </Route>
    </Routes>
  );
};

export default AppRoutes;
