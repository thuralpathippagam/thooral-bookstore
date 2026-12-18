import { surfaces } from "../design-system/theme/surfaces";
import HeaderSearch from "../components/HeaderSearch";
import { useEffect, useState, type MouseEvent } from "react";
import { AppBar, Avatar, Badge, Box, Button, Container, Divider, Drawer, IconButton, List, ListItemButton, ListItemText, Menu, MenuItem, Stack, Tooltip, Typography } from "@mui/material";

import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import DashboardOutlinedIcon from "@mui/icons-material/DashboardOutlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import LockResetOutlinedIcon from "@mui/icons-material/LockResetOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../store/store";
import { logout } from "../store/slices/authSlice";
import { getCart, getGuestCart } from "../services/cartService";
import SiteFooter from "../components/SiteFooter";
import AnnouncementBar from "../components/AnnouncementBar";

const navItems = [
  ["முகப்பு", "/"],
  ["நூல்கள்", "/books"],
  ["வகைகள்", "/categories"],
  ["நாட்குறிப்பு & நாட்காட்டி", "/diary-calendar"],
  ["சந்தா", "/membership"],
  ["எங்களைப் பற்றி", "/about"],
  ["தொடர்பு", "/contact"],
] as const;

const MainLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.auth.user);
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const initials = user?.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "U";
  const active = (path: string) => path === "/" ? location.pathname === path : location.pathname === path || location.pathname.startsWith(`${path}/`);
  const searchQuery = new URLSearchParams(location.search).get("search") || "";

  useEffect(() => {
    let disposed = false;
    let request = 0;
    const updateCount = async () => {
      const current = ++request;
      try {
        const cart = user ? await getCart() : getGuestCart();
        if (!disposed && current === request) setCartCount(cart.cartItems.reduce((sum, item) => sum + item.quantity, 0));
      } catch {
        if (!disposed && current === request) setCartCount(0);
      }
    };
    void updateCount();
    window.addEventListener("guest-cart-updated", updateCount);
    window.addEventListener("cart-updated", updateCount);
    return () => {
      disposed = true;
      window.removeEventListener("guest-cart-updated", updateCount);
      window.removeEventListener("cart-updated", updateCount);
    };
  }, [user, location.pathname]);

  const openMenu = (event: MouseEvent<HTMLElement>) => setAnchorEl(event.currentTarget);
  const signOut = async () => { setAnchorEl(null); await dispatch(logout()); navigate("/"); };
  const menuLink = (path: string) => { setAnchorEl(null); navigate(path); };

  return (
    <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column", bgcolor: "background.default", backgroundImage: surfaces.background, backgroundSize: "100% 1100px", backgroundRepeat: "no-repeat" }}>
      <Box
        component="a"
        href="#main-content"
        sx={{
          position: "fixed",
          top: -100,
          left: 16,
          zIndex: 2000,
          bgcolor: "primary.dark",
          color: "white",
          px: 2.5,
          py: 1.25,
          borderRadius: 2,
          fontWeight: 700,
          fontSize: 13,
          textDecoration: "none",
          boxShadow: "0 8px 24px rgba(23,37,84,0.25)",
          "&:focus-visible": {
            top: 12,
            outline: "3px solid #E6A84A",
            outlineOffset: 2,
          },
        }}
      >
        முதன்மைப் பகுதிக்குச் செல்க
      </Box>
      <AnnouncementBar />
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ bgcolor: surfaces.card, borderBottom: `1px solid ${surfaces.border}`, boxShadow: "0 2px 10px rgba(23,37,84,0.035)" }}>
        <Container maxWidth="xl">
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr) auto", md: "auto minmax(0, 1fr) auto" }, alignItems: "center", columnGap: { xs: 1, md: 2, lg: 3 }, rowGap: 1.25, py: 1.25 }}>
            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", minWidth: 0, justifySelf: "start" }}>
              <IconButton aria-label="வழிசெலுத்தல் பட்டியலைத் திறக்க" aria-expanded={mobileNavOpen} aria-controls={mobileNavOpen ? "mobile-navigation" : undefined} onClick={() => setMobileNavOpen(true)} sx={{ display: { md: "none" }, ml: -1 }}><MenuIcon /></IconButton>
              <Box component={Link} to="/" aria-label="தூறல் பதிப்பகம் — முகப்பு" sx={{ display: "flex", alignItems: "center", gap: 1, textDecoration: "none", minWidth: 0, color: "primary.dark", borderRadius: 1, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 3 } }}>
                <Box component="img" src="/thooral-logo.jpeg" alt="தூறல் பதிப்பகம்" sx={{ width: { xs: 60, md: 72 }, height: { xs: 44, md: 54 }, objectFit: "contain", flexShrink: 0 }} />
                <Box sx={{ display: { xs: "none", sm: "block", md: "none", lg: "block" } }}>
                  <Typography sx={{ fontSize: { sm: 14, lg: 16 }, fontWeight: 750, whiteSpace: "nowrap" }}>தூறல் பதிப்பகம்</Typography>
                  <Typography sx={{ fontSize: 10, color: "text.secondary", mt: 0.25 }}>சிந்தனை தூறலாய் வீசட்டும் தமிழ் எங்கும் பரவட்டும்</Typography>
                </Box>
              </Box>
            </Stack>
            <Box sx={{ gridColumn: { xs: "1 / -1", md: "2" }, gridRow: { xs: 2, md: 1 }, width: "100%", maxWidth: { md: 600 }, justifySelf: "center" }}>
              <HeaderSearch key={`${location.pathname}:${location.search}`} initialQuery={searchQuery} />
            </Box>
            <Stack direction="row" spacing={{ xs: 0.25, sm: 1 }} sx={{ alignItems: "center", justifySelf: "end", gridColumn: { xs: 2, md: 3 }, gridRow: 1 }}>
              {user ? (
                <Button id="account-button" onClick={openMenu} aria-label="கணக்கு பட்டியல்" aria-haspopup="menu" aria-expanded={Boolean(anchorEl)} aria-controls={anchorEl ? "account-menu" : undefined} sx={{ minWidth: 0, px: 0.75, gap: 0.75, color: "primary.dark", "&:hover": { transform: "none" } }}>
                  <Avatar sx={{ width: 30, height: 30, bgcolor: "#E9EEF9", color: "primary.main", fontSize: 12, fontWeight: 700 }}>{initials}</Avatar>
                  <Typography noWrap sx={{ display: { xs: "none", lg: "block" }, maxWidth: 95, fontSize: 12 }}>{user.name.split(" ")[0]}</Typography>
                  <KeyboardArrowDownIcon sx={{ fontSize: 17, display: { xs: "none", sm: "block" } }} />
                </Button>
              ) : <Button component={Link} to="/login" startIcon={<PersonOutlineOutlinedIcon />} sx={{ color: "primary.dark", fontSize: 12, px: 1, minWidth: 0, "& .MuiButton-startIcon": { mr: 0.5 } }}>உள்நுழைக</Button>}
              <Divider orientation="vertical" flexItem sx={{ my: 1 }} />
              <Tooltip title="வாங்கும் கூடை"><IconButton component={Link} to="/cart" aria-label={`வாங்கும் கூடை — ${cartCount} நூல்கள்`} sx={{ width: 42, height: 42, color: "primary.dark" }}><Badge badgeContent={cartCount} color="secondary" max={99} sx={{ "& .MuiBadge-badge": { fontSize: 10, minWidth: 17, height: 17 } }}><ShoppingBagOutlinedIcon sx={{ fontSize: 23 }} /></Badge></IconButton></Tooltip>
            </Stack>
          </Box>
          <Box component="nav" aria-label="முதன்மை வழிசெலுத்தல்" sx={{ display: { xs: "none", md: "flex" }, alignItems: "center", justifyContent: "center", gap: { md: 1.5, lg: 3.5 }, borderTop: "1px solid #EEE8DD" }}>
            {navItems.map(([label, path]) => <Button component={Link} to={path} key={path} aria-current={active(path) ? "page" : undefined} sx={{ py: 1.25, px: 1.5, minWidth: 0, fontSize: 12.5, borderRadius: 0, borderBottom: "2px solid", borderColor: active(path) ? "secondary.main" : "transparent", fontWeight: active(path) ? 750 : 500, color: active(path) ? "primary.main" : "text.secondary", "&:hover": { bgcolor: "transparent", color: "primary.main", transform: "none", borderColor: "secondary.main" } }}>{label}</Button>)}
          </Box>
        </Container>
      </AppBar>

      <Drawer anchor="left" open={mobileNavOpen} onClose={() => setMobileNavOpen(false)} sx={{ display: { md: "none" }, "& .MuiDrawer-paper": { width: "min(86vw, 310px)", bgcolor: "background.paper" } }}>
        <Stack direction="row" sx={{ p: 2, alignItems: "center", justifyContent: "space-between" }}>
          <Box component={Link} to="/" onClick={() => setMobileNavOpen(false)}><Box component="img" src="/thooral-logo.jpeg" alt="தூறல் பதிப்பகம்" sx={{ width: 90, height: 66, objectFit: "contain" }} /></Box>
          <IconButton aria-label="பட்டியலை மூடுக" onClick={() => setMobileNavOpen(false)}><CloseIcon /></IconButton>
        </Stack>
        <Divider />
        <Box component="nav" id="mobile-navigation" aria-label="முதன்மை வழிசெலுத்தல்">
          <List sx={{ p: 1.5 }}>{navItems.map(([label, path]) => <ListItemButton component={Link} to={path} key={path} selected={active(path)} aria-current={active(path) ? "page" : undefined} onClick={() => setMobileNavOpen(false)} sx={{ borderRadius: 1.5, mb: 0.5, py: 1.25, "&.Mui-selected": { bgcolor: "#EBEFF8", color: "primary.main" } }}><ListItemText primary={label} slotProps={{ primary: { sx: { fontSize: 13.5, fontWeight: active(path) ? 700 : 500 } } }} /></ListItemButton>)}</List>
        </Box>
        <Box sx={{ mt: "auto", p: 2 }}>
          <Button component={Link} to="/cart" onClick={() => setMobileNavOpen(false)} fullWidth variant="outlined" startIcon={<ShoppingBagOutlinedIcon />} sx={{ fontSize: 12.5 }}>வாங்கும் கூடை ({cartCount})</Button>
        </Box>
      </Drawer>

      <Menu id="account-menu" anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }} slotProps={{ list: { "aria-labelledby": "account-button" }, paper: { sx: { mt: 1, minWidth: 230, maxWidth: 300, border: `1px solid ${surfaces.border}`, borderRadius: 2, boxShadow: "0 12px 32px rgba(23,37,84,0.12)", "& .MuiMenuItem-root": { fontSize: 12.5, py: 1.25 } } } }}>
        <Box sx={{ px: 2, py: 1.25 }}><Typography noWrap sx={{ fontSize: 13, fontWeight: 700 }}>{user?.name}</Typography><Typography noWrap variant="caption" color="text.secondary">{user?.email}</Typography></Box>
        <Divider />
        {(user?.role === "admin" || (user?.role === "staff" && user.staffApproval === "approved")) && <MenuItem onClick={() => menuLink("/admin")}><DashboardOutlinedIcon fontSize="small" sx={{ mr: 1.5 }} />நிர்வாகப் பலகை</MenuItem>}
        <MenuItem onClick={() => menuLink("/profile")}><PersonOutlineOutlinedIcon fontSize="small" sx={{ mr: 1.5 }} />சுயவிவரம்</MenuItem>
        <MenuItem onClick={() => menuLink("/change-password")}><LockResetOutlinedIcon fontSize="small" sx={{ mr: 1.5 }} />கடவுச்சொல் மாற்றம்</MenuItem>
        <Divider />
        <MenuItem onClick={() => void signOut()} sx={{ color: "error.main" }}><LogoutOutlinedIcon fontSize="small" sx={{ mr: 1.5 }} />வெளியேறு</MenuItem>
      </Menu>
      <Box component="main" id="main-content" tabIndex={-1} sx={{ flex: 1, minHeight: "60vh", "&:focus": { outline: "none" } }}><Outlet /></Box>
      <SiteFooter />
    </Box>
  );
};

export default MainLayout;
