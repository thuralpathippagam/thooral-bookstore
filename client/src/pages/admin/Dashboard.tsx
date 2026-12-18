import { surfaces } from "../../design-system/theme/surfaces";
import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Chip, CircularProgress, FormControl, Grid, MenuItem, Paper, Select, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, TablePagination, Typography } from "@mui/material";
import CurrencyRupeeOutlinedIcon from "@mui/icons-material/CurrencyRupeeOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import PeopleAltOutlinedIcon from "@mui/icons-material/PeopleAltOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import { getAdminInventory, getAdminOrders, getAdminOverview, updateAdminOrderStatus, type AdminOrder, type AdminOverview, type OrderStatus } from "../../services/adminService";
import type { Book } from "../../services/bookService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { getBookImages } from "../../utils/bookImages";
import Performance from "./Performance";
import Products from "./Products";
import Users from "./Users";
import SiteContent from "./SiteContent";
import Coupons from "./Coupons";
import Categories from "./Categories";
import Contacts from "./Contacts";
import DiaryCalendar from "./DiaryCalendar";
import AdminMembership from "./Membership";
import { useSelector } from "react-redux";
import type { RootState } from "../../store/store";
import { useSearchParams } from "react-router-dom";

type View = "overview" | "performance" | "products" | "orders" | "inventory" | "users" | "content" | "contacts" | "coupons" | "categories" | "diary-calendar" | "membership";
const statuses: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const statusColor = (status: string): "default" | "success" | "warning" | "error" | "info" => status === "delivered" || status === "paid" ? "success" : status === "cancelled" || status === "failed" ? "error" : status === "shipped" || status === "processing" ? "info" : "warning";
const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value);
const statusLabel: Record<string, string> = { pending: "Pending", processing: "Processing", confirmed: "Confirmed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled", paid: "Paid", failed: "Failed", refunded: "Refunded" };

const Dashboard = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [inventory, setInventory] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [notice, setNotice] = useState("");
  const requestBusy = useRef(false);
  const updateBusy = useRef(false);
  const [updating, setUpdating] = useState("");
  const [error, setError] = useState("");
  const currentUser = useSelector((state: RootState) => state.auth.user);
  const canManageOrders = currentUser?.role === "admin" || Boolean(currentUser?.permissions.includes("orders"));
  const canManageProducts = currentUser?.role === "admin" || Boolean(currentUser?.permissions.includes("products"));
  const requestedView = (searchParams.get("view") || "overview") as View;
  const permittedViews: View[] = currentUser?.role === "admin"
    ? ["overview", "performance", "products", "orders", "inventory", "users", "content", "contacts", "coupons", "categories", "diary-calendar", "membership"]
    : ["overview", ...(currentUser?.permissions.includes("dashboard") ? ["performance" as View] : []), ...(canManageProducts ? ["products" as View, "inventory" as View, "diary-calendar" as View] : []), ...(canManageOrders ? ["orders" as View] : [])];
  const view: View = permittedViews.includes(requestedView) ? requestedView : "overview";

  const load = async () => {
    if (requestBusy.current) return;
    requestBusy.current = true;
    try {
      setLoading(true); setError("");
      const [summary, orderData, inventoryData] = await Promise.all([getAdminOverview(), canManageOrders ? getAdminOrders() : Promise.resolve([]), canManageProducts ? getAdminInventory() : Promise.resolve([])]);
      setOverview(summary.overview); setOrders(orderData); setInventory(inventoryData); setLastUpdated(new Date());
    } catch (loadError: unknown) { setError(getErrorMessage(loadError, "Unable to load admin dashboard")); }
    finally { setLoading(false); requestBusy.current = false; }
  };
  useEffect(() => {
    Promise.all([getAdminOverview(), canManageOrders ? getAdminOrders() : Promise.resolve([]), canManageProducts ? getAdminInventory() : Promise.resolve([])])
      .then(([summary, orderData, inventoryData]) => {
        setOverview(summary.overview); setOrders(orderData); setInventory(inventoryData); setLastUpdated(new Date());
      })
      .catch((loadError: unknown) => setError(getErrorMessage(loadError, "Unable to load admin dashboard")))
      .finally(() => setLoading(false));
  }, [canManageOrders, canManageProducts]);

  const changeStatus = async (id: string, status: OrderStatus) => {
    if (updateBusy.current || loading) return;
    updateBusy.current = true; setNotice("");
    try {
      setUpdating(id); setError("");
      const updated = await updateAdminOrderStatus(id, status);
      const previousStatus = orders.find(order => order._id === id)?.orderStatus;
      if (previousStatus && previousStatus !== updated.orderStatus) {
        setOverview(current => current ? { ...current, statusBreakdown: { ...current.statusBreakdown, [previousStatus]: Math.max(0, (current.statusBreakdown[previousStatus] || 0) - 1), [updated.orderStatus]: (current.statusBreakdown[updated.orderStatus] || 0) + 1 } } : current);
      }
      setOrders((current) => current.map((order) => order._id === id ? { ...order, orderStatus: updated.orderStatus } : order));
      setNotice("Order status updated successfully.");
    } catch (updateError: unknown) { setError(getErrorMessage(updateError, "Unable to update order")); }
    finally { setUpdating(""); updateBusy.current = false; }
  };

  if (loading && !lastUpdated) return <Box sx={{ minHeight: 500, display: "grid", placeItems: "center" }}><CircularProgress /></Box>;
  if (!overview && error) return <Alert severity="error" action={<Button disabled={loading} onClick={() => void load()}>Retry</Button>}>{error}</Alert>;
  const cards = [
    ["Revenue", money(overview?.revenue || 0), <CurrencyRupeeOutlinedIcon />, "Paid orders"],
    ["Orders", String(overview?.orderCount || 0), <ReceiptLongOutlinedIcon />, `${overview?.statusBreakdown.pending || 0} awaiting action`],
    ["Customers", String(overview?.customerCount || 0), <PeopleAltOutlinedIcon />, "Registered readers"],
    ["Low stock", String(overview?.lowStockCount || 0), <WarningAmberOutlinedIcon />, `${overview?.activeBookCount || 0} books currently on sale`],
  ];

  return (
    <Box>
      {["overview", "orders", "inventory"].includes(view) && <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 2.5 }}>
        <Box><Typography component="h1" sx={{ fontSize: { xs: 22, md: 26 }, fontWeight: 700 }}>{view === "overview" ? "Store overview" : view === "orders" ? "Orders" : "Inventory"}</Typography><Typography variant="body2" color="text.secondary">{lastUpdated ? `Last refreshed ${lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}` : "Store activity and tasks"}</Typography></Box>
        <Button variant="outlined" disabled={loading || Boolean(updating)} onClick={() => void load()} startIcon={loading ? <CircularProgress size={16} /> : undefined}>{loading ? "Refreshing…" : "Refresh data"}</Button>
      </Stack>}
      {notice && <Alert severity="success" role="status" onClose={() => setNotice("")} sx={{ mb: 2 }}>{notice}</Alert>}      {error && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" disabled={loading || Boolean(updating)} onClick={() => void load()}>Retry</Button>}>{error}</Alert>}
      {view === "overview" && <>
        <Grid container spacing={2}>{cards.map(([label, value, icon, note]) => <Grid key={String(label)} size={{ xs: 12, sm: 6, lg: 3 }}><Paper elevation={0} sx={{ p: 2.25, height: "100%", border: `1px solid ${surfaces.border}`, borderRadius: 3 }}><Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start" }}><Box><Typography color="text.secondary" variant="body2">{label}</Typography><Typography variant="h4" sx={{ fontWeight: 750, fontSize: 26, mt: 0.5 }}>{value}</Typography></Box><Box sx={{ width: 44, height: 44, borderRadius: 2.5, bgcolor: "rgba(30,64,175,.08)", color: "primary.main", display: "grid", placeItems: "center" }}>{icon}</Box></Stack><Typography variant="caption" color="text.secondary">{note}</Typography></Paper></Grid>)}</Grid>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 2.5 }}>
          {canManageOrders && <Button variant="outlined" onClick={() => setSearchParams({ view: "orders" })}>Manage pending orders</Button>}
          {canManageProducts && <Button variant="outlined" onClick={() => setSearchParams({ view: "inventory" })}>Check stock levels</Button>}
          {canManageProducts && <Button variant="contained" onClick={() => setSearchParams({ view: "products" })}>Manage books</Button>}
        </Stack>        {canManageOrders && <Paper elevation={0} sx={{ mt: 3, border: `1px solid ${surfaces.border}`, borderRadius: 3, overflow: "hidden" }}><Box sx={{ p: 2.25 }}><Typography variant="h5" sx={{ fontWeight: 800 }}>Recent orders</Typography></Box><OrderTable orders={orders.slice(0, 6)} updating={updating || (loading ? "refreshing" : "")} onStatusChange={changeStatus} /></Paper>}
      </>}
      {view === "orders" && <Paper elevation={0} sx={{ border: `1px solid ${surfaces.border}`, borderRadius: 3, overflow: "hidden" }}><Box sx={{ p: 2.25 }}><Typography variant="h5" sx={{ fontWeight: 800 }}>Latest orders</Typography><Typography variant="body2" color="text.secondary">Search and manage the latest 100 orders.</Typography></Box><OrderTable orders={orders} updating={updating || (loading ? "refreshing" : "")} onStatusChange={changeStatus} /></Paper>}
      {view === "inventory" && <Paper elevation={0} sx={{ border: `1px solid ${surfaces.border}`, borderRadius: 3, overflow: "hidden" }}><Box sx={{ p: 2.25 }}><Typography variant="h5" sx={{ fontWeight: 800 }}>Inventory</Typography><Typography variant="body2" color="text.secondary">Search books, ordered by lowest stock first.</Typography></Box><InventoryTable books={inventory} /></Paper>}
      {view === "performance" && <Performance />}
      {view === "products" && <Products />}
      {view === "users" && currentUser?.role === "admin" && <Users />}
      {view === "content" && currentUser?.role === "admin" && <SiteContent />}
      {view === "contacts" && currentUser?.role === "admin" && <Contacts />}
      {view === "coupons" && currentUser?.role === "admin" && <Coupons />}
      {view === "categories" && currentUser?.role === "admin" && <Categories />}
      {view === "diary-calendar" && canManageProducts && <DiaryCalendar />}
      {view === "membership" && currentUser?.role === "admin" && <AdminMembership />}
    </Box>
  );
};

const OrderRows = ({ orders, updating, onStatusChange }: { orders: AdminOrder[]; updating: string; onStatusChange: (id: string, status: OrderStatus) => Promise<void> }) => <TableContainer sx={{ overflowX: "auto" }}><Table size="small" sx={{ minWidth: 920 }}><TableHead><TableRow><TableCell>Order</TableCell><TableCell>Customer & Shipping</TableCell><TableCell>Books</TableCell><TableCell>Total</TableCell><TableCell>Payment</TableCell><TableCell>Status</TableCell><TableCell>Date</TableCell></TableRow></TableHead><TableBody>{orders.length === 0 && <TableRow><TableCell colSpan={7} sx={{ py: 4, textAlign: "center" }}>No matching orders.</TableCell></TableRow>}{orders.map((order) => <TableRow key={order._id} hover><TableCell><Typography variant="body2" sx={{ fontWeight: 800 }}>#{order._id.slice(-8).toUpperCase()}</Typography></TableCell><TableCell><Typography variant="body2" sx={{ fontWeight: 700 }}>{order.user?.name || "Customer"}</Typography><Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{order.user?.email}</Typography>{order.shippingAddress && <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>{order.shippingAddress.fullName} ({order.shippingAddress.phone}) — {order.shippingAddress.addressLine1}, {order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.postalCode}</Typography>}</TableCell><TableCell>{order.items.map((item, index) => <Typography key={index} variant="body2">{item.title}{item.selectedFormat ? ` (${item.selectedFormat === "ebook" ? "PDF" : "Printed"})` : ""} x {item.quantity}</Typography>)}</TableCell><TableCell sx={{ fontWeight: 800 }}>{money(order.totalAmount)}</TableCell><TableCell><Chip size="small" label={statusLabel[order.paymentStatus]} color={statusColor(order.paymentStatus)} /></TableCell><TableCell><FormControl size="small"><Select inputProps={{ "aria-label": `Status for order ${order._id.slice(-8)}` }} value={order.orderStatus} disabled={Boolean(updating) || order.orderStatus === "delivered" || order.orderStatus === "cancelled"} onChange={(event) => void onStatusChange(order._id, event.target.value as OrderStatus)} sx={{ minWidth: 150 }}>{statuses.map((status) => <MenuItem key={status} value={status} disabled={order.paymentStatus !== "paid" && status !== "pending" && status !== "cancelled"}>{statusLabel[status]}</MenuItem>)}</Select></FormControl></TableCell><TableCell>{new Date(order.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</TableCell></TableRow>)}</TableBody></Table></TableContainer>;

const InventoryRows = ({ books }: { books: Book[] }) => <TableContainer sx={{ overflowX: "auto" }}><Table size="small" sx={{ minWidth: 750 }}><TableHead><TableRow><TableCell>Title</TableCell><TableCell>Category</TableCell><TableCell>Type</TableCell><TableCell>Price</TableCell><TableCell>Stock</TableCell><TableCell>State</TableCell></TableRow></TableHead><TableBody>{books.length === 0 && <TableRow><TableCell colSpan={6} sx={{ py: 4, textAlign: "center" }}>No matching books.</TableCell></TableRow>}{books.map((book) => <TableRow key={book._id} hover><TableCell><Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}><Box component="img" src={getBookImages(book)[0]?.url || "/thooral-logo.jpeg"} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/thooral-logo.jpeg"; }} alt={book.title} loading="lazy" sx={{ width: 36, height: 48, objectFit: "contain", bgcolor: "#EEE", borderRadius: 1 }} /><Box><Typography variant="body2" sx={{ fontWeight: 800 }}>{book.title}</Typography><Typography variant="caption" color="text.secondary">{book.author}</Typography></Box></Stack></TableCell><TableCell>{book.category?.name || "—"}</TableCell><TableCell sx={{ textTransform: "capitalize" }}>{book.bookType}</TableCell><TableCell>{money(book.salePrice ?? book.price)}</TableCell><TableCell><Chip size="small" icon={book.stock <= 5 && book.bookType !== "ebook" ? <Inventory2OutlinedIcon /> : undefined} label={book.bookType === "ebook" ? "Digital" : book.stock} color={book.stock <= 5 && book.bookType !== "ebook" ? "warning" : "default"} /></TableCell><TableCell><Chip size="small" label={book.isActive === false ? "Hidden" : book.isFeatured ? "Featured" : "Active"} color={book.isFeatured ? "success" : "default"} /></TableCell></TableRow>)}</TableBody></Table></TableContainer>;

type OrderTableProps = { orders: AdminOrder[]; updating: string; onStatusChange: (id: string, status: OrderStatus) => Promise<void> };
const OrderTable = ({ orders, ...props }: OrderTableProps) => {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(10);
  const term = query.trim().toLocaleLowerCase();
  const filtered = orders.filter(
    (order) =>
      (status === "all" || order.orderStatus === status) &&
      (paymentFilter === "all" || order.paymentStatus === paymentFilter) &&
      [
        order._id,
        order.user?.name,
        order.user?.email,
        order.shippingAddress?.phone,
        order.shippingAddress?.postalCode,
        ...order.items.map((item) => item.title),
      ].some((value) => value?.toLocaleLowerCase().includes(term))
  );
  const currentPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / rows) - 1));
  return <>
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ px: 2.25, pb: 2 }}>
      <TextField size="small" label="Search order, customer, phone or book" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} />
      <TextField select size="small" label="Payment status" value={paymentFilter} sx={{ minWidth: 160, maxWidth: { sm: 200 } }} onChange={event => { setPaymentFilter(event.target.value); setPage(0); }}>
        <MenuItem value="all">All payments</MenuItem>
        {(["paid", "pending", "failed", "refunded"] as const).map(value => <MenuItem key={value} value={value}>{statusLabel[value]}</MenuItem>)}
      </TextField>
      <TextField select size="small" label="Order status" value={status} sx={{ minWidth: 170, maxWidth: { sm: 220 } }} onChange={event => { setStatus(event.target.value); setPage(0); }}><MenuItem value="all">All statuses</MenuItem>{statuses.map(value => <MenuItem key={value} value={value}>{statusLabel[value]}</MenuItem>)}</TextField>
    </Stack>
    <OrderRows orders={filtered.slice(currentPage * rows, (currentPage + 1) * rows)} {...props} />
    <TablePagination component="div" count={filtered.length} page={currentPage} rowsPerPage={rows} rowsPerPageOptions={[10, 25, 50]} onPageChange={(_, value) => setPage(value)} onRowsPerPageChange={event => { setRows(Number(event.target.value)); setPage(0); }} sx={{ overflowX: "auto" }} />
  </>;
};
const InventoryTable = ({ books }: { books: Book[] }) => {
  const [query, setQuery] = useState("");
  const [stock, setStock] = useState("all");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(10);
  const term = query.trim().toLocaleLowerCase();
  const filtered = books.filter(book => [book.title, book.author, book.category?.name].some(value => value?.toLocaleLowerCase().includes(term)) && (stock === "all" || (book.bookType !== "ebook" && (stock === "out" ? book.stock === 0 : book.stock <= 5))));
  const currentPage = Math.min(page, Math.max(0, Math.ceil(filtered.length / rows) - 1));
  return <>
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ px: 2.25, pb: 2 }}>
      <TextField size="small" label="Search title, author or category" value={query} onChange={event => { setQuery(event.target.value); setPage(0); }} />
      <TextField select size="small" label="Stock" value={stock} sx={{ minWidth: 170, maxWidth: { sm: 220 } }} onChange={event => { setStock(event.target.value); setPage(0); }}><MenuItem value="all">All stock</MenuItem><MenuItem value="low">Low stock (5 or fewer)</MenuItem><MenuItem value="out">Out of stock</MenuItem></TextField>
    </Stack>
    <InventoryRows books={filtered.slice(currentPage * rows, (currentPage + 1) * rows)} />
    <TablePagination component="div" count={filtered.length} page={currentPage} rowsPerPage={rows} rowsPerPageOptions={[10, 25, 50]} onPageChange={(_, value) => setPage(value)} onRowsPerPageChange={event => { setRows(Number(event.target.value)); setPage(0); }} sx={{ overflowX: "auto" }} />
  </>;
};
export default Dashboard;
