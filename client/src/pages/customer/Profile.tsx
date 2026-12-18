import { surfaces } from "../../design-system/theme/surfaces";
import { Link } from "react-router-dom";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Alert, Avatar, Box, Button, Chip, Container, Divider, Link as MuiLink, Paper, Stack, TextField, Typography } from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../../store/store";
import { fetchCurrentUser } from "../../store/slices/authSlice";
import { updateProfile, verifyRegistrationOtp } from "../../services/authService";
import { getMyOrders, type CustomerOrder, type CustomerOrderItem } from "../../services/orderService";
import {
  getMyMembership,
  getMyMembershipHistory,
  type MembershipRecord,
  type SubscriptionPaymentRecord,
} from "../../services/membershipService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import AddressManager from "../../components/profile/AddressManager";

const orderStatusLabel: Record<string, string> = {
  pending: "நிலுவையில்",
  confirmed: "உறுதிசெய்யப்பட்டது",
  processing: "செயலாக்கத்தில்",
  shipped: "அனுப்பப்பட்டது",
  delivered: "வழங்கப்பட்டது",
  cancelled: "ரத்து செய்யப்பட்டது",
};

const paymentStatusLabel: Record<string, string> = {
  pending: "நிலுவையில்",
  paid: "செலுத்தப்பட்டது",
  failed: "தோல்வி",
  refunded: "திரும்பப் பெறப்பட்டது",
};

const itemBookHref = (item: CustomerOrderItem): string | null => {
  if (!item.book) return null;
  if (typeof item.book === "string") return `/books/${encodeURIComponent(item.book)}`;
  if (item.book.slug) return `/books/${encodeURIComponent(item.book.slug)}`;
  if (item.book._id) return `/books/${encodeURIComponent(item.book._id)}`;
  return null;
};

const Profile = () => {
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch<AppDispatch>();
  const [form, setForm] = useState(() => ({ name: user?.name || "", email: user?.email || "", phone: user?.phone || "", currentPassword: "" }));
  const [editing, setEditing] = useState(false);
  const [otpMode, setOtpMode] = useState(false);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [showAllOrders, setShowAllOrders] = useState(false);
  const [accountType, setAccountType] = useState<"general" | "subscriber">("general");
  const [activeMembership, setActiveMembership] = useState<MembershipRecord | null>(null);
  const [latestMembership, setLatestMembership] = useState<MembershipRecord | null>(null);
  const [membershipPayments, setMembershipPayments] = useState<SubscriptionPaymentRecord[]>([]);
  const [membershipLoading, setMembershipLoading] = useState(true);
  const busy = useRef(false);
  const changedEmail = form.email.trim().toLowerCase() !== user?.email.toLowerCase();

  useEffect(() => {
    let active = true;
    void Promise.all([
      getMyOrders(),
      getMyMembership().catch(() => null),
      getMyMembershipHistory().catch(() => null),
    ])
      .then(([orderData, memData, historyData]) => {
        if (!active) return;
        setOrders(orderData);
        if (memData) {
          setAccountType(memData.accountType);
          setActiveMembership(memData.activeMembership);
          setLatestMembership(memData.latestMembership);
        }
        if (historyData) {
          setMembershipPayments(historyData.payments || []);
        }
      })
      .finally(() => {
        if (active) {
          setOrdersLoading(false);
          setMembershipLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (otpMode) { await verify(); return; }
    if (!editing || busy.current) return;
    busy.current = true;
    try {
      setLoading(true); setError(""); setMessage("");
      const result = await updateProfile(form);
      setMessage(result.message);
      if (result.verificationRequired) setOtpMode(true);
      else { await dispatch(fetchCurrentUser()).unwrap(); setEditing(false); }
    } catch (saveError: unknown) {
      setError(getErrorMessage(saveError, "சுயவிவரத்தைப் புதுப்பிக்க முடியவில்லை"));
    } finally { busy.current = false; setLoading(false); }
  };

  const verify = async () => {
    if (busy.current || otp.length !== 6) return;
    busy.current = true;
    try {
      setLoading(true); setError(""); setMessage("");
      await verifyRegistrationOtp(form.email, otp);
      await dispatch(fetchCurrentUser()).unwrap();
      setOtpMode(false); setEditing(false); setOtp(""); setForm(current => ({ ...current, currentPassword: "" }));
      setMessage("புதிய மின்னஞ்சல் உறுதிசெய்யப்பட்டு சுயவிவரம் புதுப்பிக்கப்பட்டது");
    } catch (verifyError: unknown) {
      setError(getErrorMessage(verifyError, "OTP-ஐ உறுதிசெய்ய முடியவில்லை"));
    } finally { busy.current = false; setLoading(false); }
  };

  if (!user) return null;
  const initials = user.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const confirmedOrders = orders.filter((order) => order.paymentStatus === "paid" || order.orderStatus !== "pending");
  const visibleOrders = showAllOrders || confirmedOrders.length === 0 ? orders : confirmedOrders;

  return <Container maxWidth="md" sx={{ py: { xs: 5, md: 9 } }}>
    <Paper elevation={0} sx={{ border: "1px solid rgba(30,64,175,.12)", borderRadius: 4, overflow: "hidden" }}>
      <Box sx={{ p: { xs: 3, sm: 4 }, bgcolor: surfaces.subtle, color: "primary.dark" }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2.5} sx={{ alignItems: { sm: "center" } }}>
          <Avatar sx={{ width: 76, height: 76, bgcolor: "secondary.main", color: "primary.dark", fontSize: 25, fontWeight: 900 }}>{initials}</Avatar>
          <Box>
            <Typography component="h1" variant="h4" sx={{ fontWeight: 750, overflowWrap: "anywhere" }}>{user.name}</Typography>
            <Typography sx={{ opacity: .8, overflowWrap: "anywhere" }}>{user.email}</Typography>
            <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1, flexWrap: "wrap" }}>
              <Chip
                size="small"
                label={accountType === "subscriber" && activeMembership ? "சந்தா உறுப்பினர்" : "பொதுக் கணக்கு"}
                color={accountType === "subscriber" && activeMembership ? "success" : "default"}
                sx={{
                  bgcolor: accountType === "subscriber" && activeMembership ? undefined : surfaces.accent,
                  color: accountType === "subscriber" && activeMembership ? undefined : "primary.main",
                  fontWeight: 700,
                }}
              />
              {activeMembership && (
                <Chip
                  size="small"
                  variant="outlined"
                  label={activeMembership.planSnapshot.name}
                  sx={{ fontWeight: 700 }}
                />
              )}
            </Stack>
          </Box>
        </Stack>
      </Box>
      <Box component="form" onSubmit={save} sx={{ p: { xs: 3, sm: 4 } }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {message && <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert>}
        {otpMode ? <Stack spacing={2}>
          <Typography variant="h6" sx={{ fontWeight: 850 }}>புதிய மின்னஞ்சலை உறுதிசெய்யவும்</Typography>
          <Typography color="text.secondary">{form.email} மின்னஞ்சலுக்கு அனுப்பப்பட்ட 6 இலக்கக் குறியீட்டை உள்ளிடுங்கள்.</Typography>
          <TextField disabled={loading} autoComplete="one-time-code" slotProps={{ htmlInput: { inputMode: "numeric", maxLength: 6 } }} label="6 இலக்க OTP" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} />
          <Button variant="contained" disabled={loading || otp.length !== 6} type="submit">மின்னஞ்சலை உறுதிசெய்க</Button>
        </Stack> : <>
          <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 3 }}>
            <Box><Typography variant="h5" sx={{ fontWeight: 850 }}>தனிப்பட்ட தகவல்கள்</Typography><Typography color="text.secondary">உங்கள் கணக்குத் தகவல்களை நிர்வகிக்கவும்.</Typography></Box>
            {!editing && <Button variant="outlined" onClick={() => { setForm({ name: user.name, email: user.email, phone: user.phone || "", currentPassword: "" }); setMessage(""); setError(""); setEditing(true); }}>சுயவிவரத்தைத் திருத்து</Button>}
          </Stack>
          <Divider sx={{ mb: 3 }} />
          {!editing ? <Box component="dl" sx={{ m: 0 }}>{[["முழுப் பெயர்", user.name], ["மின்னஞ்சல்", user.email], ["தொலைபேசி", user.phone]].map(([label, value]) => <Box key={label} sx={{ py: 1.5 }}><Typography component="dt" sx={{ fontSize: 13, color: "text.secondary" }}>{label}</Typography><Typography component="dd" sx={{ m: 0, mt: .5, overflowWrap: "anywhere" }}>{value || "—"}</Typography></Box>)}</Box> : <Stack spacing={2}>
            <TextField disabled={loading} autoComplete="name" required label="முழுப் பெயர்" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
            <TextField disabled={loading} autoComplete="email" required type="email" label="மின்னஞ்சல்" value={form.email} helperText={editing ? "மின்னஞ்சலை மாற்றினால் OTP உறுதிப்படுத்தல் தேவை" : undefined} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} />
            <TextField disabled={loading} autoComplete="tel-national" slotProps={{ htmlInput: { inputMode: "numeric", pattern: "[0-9]{10}" } }} required label="10 இலக்க தொலைபேசி எண்" value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value.replace(/\D/g, "").slice(0, 10) }))} />
            {editing && changedEmail && <TextField disabled={loading} autoComplete="current-password" required type="password" label="மின்னஞ்சலை மாற்ற தற்போதைய கடவுச்சொல்" value={form.currentPassword} onChange={(event) => setForm((current) => ({ ...current, currentPassword: event.target.value }))} />}
            {editing && <Stack direction="row" spacing={2}><Button type="submit" variant="contained" disabled={loading}>{loading ? "சேமிக்கப்படுகிறது…" : "மாற்றங்களைச் சேமிக்க"}</Button><Button disabled={loading} color="inherit" onClick={() => { setEditing(false); setError(""); setMessage(""); setForm({ name: user.name, email: user.email, phone: user.phone, currentPassword: "" }); }}>ரத்து</Button></Stack>}
          </Stack>}
        </>}
      </Box>
    </Paper>

    <Paper elevation={0} sx={{ mt: 3, p: { xs: 3, sm: 4 }, border: "1px solid rgba(30,64,175,.12)", borderRadius: 4 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 2.5 }}>
        <Box>
          <Typography component="h2" variant="h5" sx={{ fontWeight: 850, mb: 0.5 }}>சந்தா மற்றும் உறுப்பினர் விவரம்</Typography>
          <Typography color="text.secondary">உங்கள் கணக்கு நிலை, சந்தா சலுகைகள் மற்றும் கட்டண வரலாறு.</Typography>
        </Box>
        <Button component={Link} to="/membership" variant="contained" size="small">
          {activeMembership ? "சந்தாவைப் புதுப்பிக்க" : latestMembership?.status === "expired" ? "மீண்டும் புதுப்பிக்க" : "சந்தாவில் இணைய"}
        </Button>
      </Stack>

      {membershipLoading ? (
        <Typography>ஏற்றப்படுகிறது…</Typography>
      ) : activeMembership ? (
        <Stack spacing={2}>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, bgcolor: "#F0FDF4", borderColor: "#BBF7D0" }}>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "space-between" }}>
              <Box>
                <Chip size="small" label="செயலில் உள்ளது (Active)" color="success" sx={{ mb: 1, fontWeight: 700 }} />
                <Typography variant="h6" sx={{ fontWeight: 800, color: "#14532D" }}>
                  {activeMembership.planSnapshot.name}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                  தொடக்கம்: <strong>{activeMembership.startDate ? new Date(activeMembership.startDate).toLocaleDateString("ta-IN") : "—"}</strong> · காலாவதி: <strong>{activeMembership.endDate ? new Date(activeMembership.endDate).toLocaleDateString("ta-IN") : "—"}</strong>
                </Typography>
              </Box>
              <Box sx={{ textAlign: { sm: "right" } }}>
                <Typography variant="body2" sx={{ fontWeight: 750, color: "#166534" }}>
                  {activeMembership.planSnapshot.discountType === "percentage"
                    ? `${activeMembership.planSnapshot.discountValue}% உறுப்பினர் தள்ளுபடி`
                    : `₹${activeMembership.planSnapshot.discountValue} உறுப்பினர் தள்ளுபடி`}
                </Typography>
              </Box>
            </Stack>
            {activeMembership.planSnapshot.benefits?.length > 0 && (
              <Box sx={{ mt: 1.5, pt: 1.5, borderTop: "1px solid #BBF7D0" }}>
                <Typography variant="caption" sx={{ fontWeight: 700, color: "#166534", display: "block", mb: 0.5 }}>
                  கிடைக்கும் சலுகைகள்:
                </Typography>
                {activeMembership.planSnapshot.benefits.map((b, i) => (
                  <Typography key={i} variant="body2" sx={{ color: "#14532D" }}>• {b}</Typography>
                ))}
              </Box>
            )}
          </Paper>
        </Stack>
      ) : latestMembership ? (
        <Alert severity="warning" sx={{ borderRadius: 2.5 }}>
          உங்கள் <strong>{latestMembership.planSnapshot.name}</strong> சந்தா{" "}
          {latestMembership.status === "cancelled" ? "ரத்து செய்யப்பட்டது" : "காலாவதியானது"} (
          {latestMembership.endDate ? new Date(latestMembership.endDate).toLocaleDateString("ta-IN") : "—"}). தற்போது பொதுக் கணக்கு (வழக்கமான விலை) செயலில் உள்ளது.
        </Alert>
      ) : (
        <Alert severity="info" sx={{ borderRadius: 2.5 }}>
          நீங்கள் தற்போது <strong>பொதுக் கணக்கு (General Account)</strong> நிலையில் உள்ளீர்கள். சிறப்பு நூல் தள்ளுபடிகளைப் பெற சந்தா உறுப்பினராக இணையலாம்.
        </Alert>
      )}

      {membershipPayments.length > 0 && (
        <Box sx={{ mt: 2.5 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1 }}>சந்தா கட்டண வரலாறு</Typography>
          <Stack spacing={1}>
            {membershipPayments.slice(0, 5).map((p) => (
              <Paper key={p._id} variant="outlined" sx={{ p: 1.5, borderRadius: 2, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    ₹{p.amount.toFixed(2)} · {paymentStatusLabel[p.paymentStatus] || p.paymentStatus}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Order: {p.razorpayOrderId}{p.razorpayPaymentId ? ` · Pay: ${p.razorpayPaymentId}` : ""}
                  </Typography>
                </Box>
                <Typography variant="caption" color="text.secondary">
                  {new Date(p.verifiedAt || p.createdAt).toLocaleDateString("ta-IN", { day: "numeric", month: "short", year: "numeric" })}
                </Typography>
              </Paper>
            ))}
          </Stack>
        </Box>
      )}
    </Paper>

    <Paper elevation={0} sx={{ mt: 3, p: { xs: 3, sm: 4 }, border: "1px solid rgba(30,64,175,.12)", borderRadius: 4 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 3 }}>
        <Box>
          <Typography component="h2" variant="h5" sx={{ fontWeight: 850, mb: 0.5 }}>எனது ஆர்டர்கள்</Typography>
          <Typography color="text.secondary">நீங்கள் வாங்கிய நூல்கள் மற்றும் ஆர்டர் நிலை விவரங்கள்.</Typography>
        </Box>
        {orders.length > confirmedOrders.length && confirmedOrders.length > 0 && (
          <Button size="small" variant="outlined" onClick={() => setShowAllOrders((prev) => !prev)}>
            {showAllOrders ? "உறுதிசெய்யப்பட்ட ஆர்டர்கள் மட்டும்" : `அனைத்து ஆர்டர்கள் (${orders.length})`}
          </Button>
        )}
      </Stack>
      {ordersLoading ? (
        <Typography>ஏற்றப்படுகிறது…</Typography>
      ) : visibleOrders.length === 0 ? (
        <Box sx={{ py: 2 }}>
          <Typography color="text.secondary" sx={{ mb: 2 }}>நீங்கள் இன்னும் எந்த ஆர்டரும் செய்யவில்லை.</Typography>
          <Button component={Link} to="/books" variant="outlined">நூல்களை ஆராயுங்கள்</Button>
        </Box>
      ) : (
        <Stack spacing={2}>
          {visibleOrders.map((order) => (
            <Paper key={order._id} variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 1.5 }}>
                <Box>
                  <Typography sx={{ fontWeight: 800 }}>ஆர்டர் #{order._id.slice(-8).toUpperCase()}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(order.createdAt).toLocaleDateString("ta-IN", { day: "numeric", month: "long", year: "numeric" })}
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                  <Chip size="small" label={`கட்டணம்: ${paymentStatusLabel[order.paymentStatus] || order.paymentStatus}`} color={order.paymentStatus === "paid" ? "success" : order.paymentStatus === "failed" ? "error" : "default"} />
                  <Chip size="small" label={`நிலை: ${orderStatusLabel[order.orderStatus] || order.orderStatus}`} color={order.orderStatus === "delivered" ? "success" : order.orderStatus === "cancelled" ? "error" : "primary"} variant="outlined" />
                </Stack>
              </Stack>
              <Divider sx={{ my: 1.5 }} />
              <Stack spacing={1}>
                {order.items.map((item, idx) => {
                  const href = itemBookHref(item);
                  return (
                    <Stack key={`${order._id}-${idx}`} direction="row" sx={{ justifyContent: "space-between", gap: 2 }}>
                      {href ? (
                        <MuiLink component={Link} to={href} underline="hover" sx={{ fontSize: 14, fontWeight: 600, color: "primary.main", overflowWrap: "anywhere" }}>
                          {item.title} ({item.selectedFormat === "ebook" ? "மின்னூல் PDF" : "அச்சு நூல்"}) × {item.quantity}
                        </MuiLink>
                      ) : (
                        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                          {item.title} ({item.selectedFormat === "ebook" ? "மின்னூல் PDF" : "அச்சு நூல்"}) × {item.quantity}
                        </Typography>
                      )}
                      <Typography variant="body2" sx={{ fontWeight: 700, flexShrink: 0 }}>
                        ₹{(item.price * item.quantity).toFixed(2)}
                      </Typography>
                    </Stack>
                  );
                })}
              </Stack>
              <Divider sx={{ my: 1.5 }} />
              <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                <Typography variant="body2" color="text.secondary">மொத்த தொகை</Typography>
                <Typography sx={{ fontWeight: 800, color: "primary.dark" }}>₹{order.totalAmount.toFixed(2)}</Typography>
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}
    </Paper>

    <Paper variant="outlined" sx={{ mt: 3, p: 3, borderRadius: 3, borderColor: surfaces.border, bgcolor: surfaces.subtle }}><Typography component="h2" sx={{ fontSize: 20, fontWeight: 700, mb: 1 }}>கணக்குப் பாதுகாப்பு</Typography><Button component={Link} to="/change-password" variant="outlined">கடவுச்சொல்லை மாற்றுக</Button></Paper>
    <AddressManager />
  </Container>;
};

export default Profile;
