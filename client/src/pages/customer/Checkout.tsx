import { surfaces } from "../../design-system/theme/surfaces";
import PolicyLinks from "../../components/PolicyLinks";
import { formatPrice, formatLabel } from "../../utils/bookPricing";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Alert, Box, Button, Checkbox, CircularProgress, Container, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, Grid, IconButton, Paper, Radio, RadioGroup, Stack, TextField, Tooltip, Typography } from "@mui/material";
import AddLocationAltOutlinedIcon from "@mui/icons-material/AddLocationAltOutlined";
import CheckCircleOutlinedIcon from "@mui/icons-material/CheckCircleOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import type { RootState } from "../../store/store";
import { createAddress, deleteAddress, getAddresses, updateAddress, type Address, type AddressInput } from "../../services/addressService";
import { getCart, type CartData } from "../../services/cartService";
import { createOrder, verifyPayment, type RazorpaySuccessResponse } from "../../services/orderService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { applyCoupon } from "../../services/couponService";
import { previewCartMembershipDiscount, type MembershipDiscountPreview } from "../../services/membershipService";
import { getBookImages, cloudinaryImageUrl } from "../../utils/bookImages";

interface RazorpayOptions {
  key: string; amount: number | string; currency: string; name: string; description: string; order_id: string;
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
  prefill: { name?: string; email?: string; contact?: string };
  theme: { color: string }; modal: { ondismiss: () => void };
}
interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", callback: (response: { error?: { description?: string } }) => void) => void;
}
declare global { interface Window { Razorpay?: new (options: RazorpayOptions) => RazorpayInstance; } }

const emptyAddress: AddressInput = { fullName: "", phone: "", addressLine1: "", addressLine2: "", city: "", state: "", postalCode: "", country: "India", isDefault: true };

const loadRazorpay = async () => {
  if (window.Razorpay) return true;
  return new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) { existing.addEventListener("load", () => resolve(true), { once: true }); existing.addEventListener("error", () => resolve(false), { once: true }); return; }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

const Checkout = () => {
  const navigate = useNavigate();
  const user = useSelector((state: RootState) => state.auth.user);
  const [cart, setCart] = useState<CartData | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [form, setForm] = useState<AddressInput>(emptyAddress);
  const [showForm, setShowForm] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState("");
  const [deletingAddressId, setDeletingAddressId] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponApplying, setCouponApplying] = useState(false);
  const [couponMessage, setCouponMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);
  const [paying, setPaying] = useState(false);
  const [success, setSuccess] = useState(false);
  const [confirmedOrderId, setConfirmedOrderId] = useState("");
  const [error, setError] = useState("");

  const [retry, setRetry] = useState(0);
  const [couponError, setCouponError] = useState("");
  const [addressErrors, setAddressErrors] = useState<Partial<Record<keyof AddressInput, string>>>({});
  const [orderNeedsShipping, setOrderNeedsShipping] = useState(false);
  const [memberDiscount, setMemberDiscount] = useState<MembershipDiscountPreview | null>(null);
  const paymentBusy = useRef(false);
  useEffect(() => {
    let active = true;
    const loadCheckout = async () => {
      setLoading(true); setError("");
      try {
        const [cartData, addressData, memDiscount] = await Promise.all([
          getCart(),
          getAddresses(),
          previewCartMembershipDiscount().catch(() => null),
        ]);
        if (!active) return;
        setCart(cartData);
        setAddresses(addressData);
        setMemberDiscount(memDiscount);
        const preferred = addressData.find((address) => address.isDefault) || addressData[0];
        setSelectedAddressId(preferred?._id || "");
        setShowForm(addressData.length === 0);
      } catch (loadError: unknown) {
        if (active) setError(getErrorMessage(loadError, "கட்டணப் பக்கத்தை ஏற்ற முடியவில்லை"));
      } finally { if (active) setLoading(false); }
    };
    void loadCheckout();
    return () => { active = false; };
  }, [retry]);

  const subtotal = useMemo(() => cart?.cartItems.reduce((sum, item) => sum + formatPrice(item.book, item.selectedFormat) * item.quantity, 0) ?? 0, [cart]);
  const needsShipping = cart?.cartItems.some((item) => item.selectedFormat === "physical") ?? false;
  const estimatedShipping = !needsShipping || subtotal >= 1000 ? 0 : 50;
  const rawMemberDiscount = memberDiscount?.eligible ? memberDiscount.membershipDiscount : 0;
  const effectiveCouponDiscount =
    !memberDiscount?.allowCouponStacking && couponDiscount > 0 && rawMemberDiscount > couponDiscount
      ? 0
      : couponDiscount;
  const effectiveMemberDiscount =
    !memberDiscount?.allowCouponStacking && couponDiscount > 0 && couponDiscount >= rawMemberDiscount
      ? 0
      : rawMemberDiscount;
  const totalDiscount = effectiveCouponDiscount + effectiveMemberDiscount;
  const applyCouponCode = async () => { if (!couponCode.trim()) { setError("கூப்பன் குறியீட்டை உள்ளிடவும்"); return; } try { setCouponApplying(true); setCouponError(""); setCouponMessage(""); const result = await applyCoupon(couponCode.trim(), subtotal); setCouponDiscount(result.discount); setCouponCode(result.coupon.code); setCouponMessage(`கூப்பன் பயன்படுத்தப்பட்டது. ₹${result.discount.toFixed(2)} தள்ளுபடி கிடைத்தது.`); } catch (couponError: unknown) { setCouponDiscount(0); setCouponError(getErrorMessage(couponError, "கூப்பனைப் பயன்படுத்த முடியவில்லை")); } finally { setCouponApplying(false); } };
  const handleAddressChange = (field: keyof AddressInput, value: string) => { setForm((current) => ({ ...current, [field]: value })); setAddressErrors(current => ({ ...current, [field]: undefined })); };

  const handleSaveAddress = async () => {
    if (savingAddress || paying) return;
    const errors: Partial<Record<keyof AddressInput, string>> = {};
    for (const field of ["fullName", "phone", "addressLine1", "city", "state", "postalCode", "country"] as const) { if (!form[field].trim()) errors[field] = "இந்த விவரத்தை உள்ளிடவும்"; }
    if (!/^[0-9]{10}$/.test(form.phone.trim())) errors.phone = "10 இலக்க தொலைபேசி எண்ணை உள்ளிடவும்";
    if (!/^[0-9]{6}$/.test(form.postalCode.trim())) errors.postalCode = "6 இலக்க அஞ்சல் குறியீட்டை உள்ளிடவும்";
    setAddressErrors(errors);
    if (Object.keys(errors).length) return;
    try {
      setSavingAddress(true); setError("");
      const address = editingAddressId ? await updateAddress(editingAddressId, form) : await createAddress(form);
      setAddresses((current) => editingAddressId ? current.map((item) => item._id === address._id ? address : item) : [address, ...current]);
      setSelectedAddressId(address._id); setShowForm(false); setForm(emptyAddress);
      setEditingAddressId("");
    } catch (saveError: unknown) { setError(getErrorMessage(saveError, "முகவரியைச் சேமிக்க முடியவில்லை")); }
    finally { setSavingAddress(false); }
  };

  const editAddress = (address: Address) => { setAddressErrors({}); setEditingAddressId(address._id); setForm({ fullName: address.fullName, phone: address.phone, addressLine1: address.addressLine1, addressLine2: address.addressLine2 || "", city: address.city, state: address.state, postalCode: address.postalCode, country: address.country, isDefault: address.isDefault }); setShowForm(true); };
  const removeAddress = async (id: string) => { try { setError(""); await deleteAddress(id); const next = addresses.filter((address) => address._id !== id); setAddresses(next); if (selectedAddressId === id) setSelectedAddressId(next.find((address) => address.isDefault)?._id || next[0]?._id || ""); setDeletingAddressId(""); } catch (deleteError: unknown) { setError(getErrorMessage(deleteError, "முகவரியை நீக்க முடியவில்லை")); setDeletingAddressId(""); } };

  const [policiesAccepted, setPoliciesAccepted] = useState(false);
  const handlePayment = async () => {
    if (!policiesAccepted) { setError("கட்டணம் செலுத்துவதற்கு முன் விதிமுறைகள் மற்றும் வாங்குதல் கொள்கைகளைப் படித்து ஏற்றுக்கொள்ளவும்."); return; }
    if (paymentBusy.current || savingAddress || couponApplying) return;
    if (needsShipping && !selectedAddressId) { setError("முதலில் விநியோக முகவரியைத் தேர்ந்தெடுக்கவும் அல்லது சேர்க்கவும்"); return; }
    try {
      paymentBusy.current = true; setPaying(true); setOrderNeedsShipping(needsShipping); setError("");
      if (!(await loadRazorpay()) || !window.Razorpay) throw new Error("Razorpay கட்டணச் சேவையை ஏற்ற முடியவில்லை. இணைய இணைப்பைச் சரிபார்க்கவும்.");
      const checkout = await createOrder(selectedAddressId, couponDiscount > 0 ? couponCode.trim() : undefined, policiesAccepted);
      const selectedAddress = addresses.find((address) => address._id === selectedAddressId);
      const razorpay = new window.Razorpay({
        key: checkout.razorpay.key, amount: checkout.razorpay.amount, currency: checkout.razorpay.currency,
        name: "தூறல் பதிப்பகம்", description: `ஆர்டர் ${checkout.order.id}-க்கான கட்டணம்`, order_id: checkout.razorpay.orderId,
        handler: async (paymentResponse) => {
          try {
            await verifyPayment(paymentResponse);
            setConfirmedOrderId(checkout.order.id);
            setSuccess(true);
            setCart((current) => current ? { ...current, cartItems: [] } : current);
            window.dispatchEvent(new Event("cart-updated"));
          } catch (verificationError: unknown) {
            setError(getErrorMessage(verificationError, "கட்டணம் பெறப்பட்டது; ஆனால் உறுதிப்படுத்தல் தோல்வியடைந்தது. உங்கள் கட்டண எண்ணுடன் ஆதரவைத் தொடர்புகொள்ளவும்."));
          } finally { paymentBusy.current = false; setPaying(false); }
        },
        prefill: { name: selectedAddress?.fullName || user?.name, email: user?.email, contact: selectedAddress?.phone || user?.phone },
        theme: { color: "#1E40AF" }, modal: { ondismiss: () => { paymentBusy.current = false; setPaying(false); } },
      });
      razorpay.on("payment.failed", (response) => { setError(response.error?.description || "கட்டணம் தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்."); paymentBusy.current = false; setPaying(false); });
      razorpay.open();
    } catch (paymentError: unknown) { setError(getErrorMessage(paymentError, "கட்டணத்தைத் தொடங்க முடியவில்லை")); paymentBusy.current = false; setPaying(false); }
  };

  if (loading) return <Box sx={{ minHeight: 500, display: "grid", placeItems: "center" }}><CircularProgress /></Box>;
  if (!cart && error) return <Container maxWidth="md" sx={{ py: 6 }}><Alert severity="error" action={<Button onClick={() => setRetry(value => value + 1)}>மீண்டும்</Button>}>{error}</Alert></Container>;
  if (success) return (
    <Container maxWidth="sm" sx={{ py: { xs: 8, md: 12 } }}>
      <Paper elevation={0} sx={{ p: { xs: 4, md: 6 }, textAlign: "center", borderRadius: 4, border: `1px solid ${surfaces.border}` }}>
        <CheckCircleOutlinedIcon color="success" sx={{ fontSize: 72 }} />
        <Typography component="h1" variant="h4" sx={{ mt: 2, fontWeight: 800 }}>
          கட்டணம் வெற்றிகரமாக முடிந்தது!
        </Typography>
        {confirmedOrderId && (
          <Typography sx={{ mt: 1, fontWeight: 700, color: "primary.main" }}>
            ஆர்டர் எண்: #{confirmedOrderId.slice(-8).toUpperCase()}
          </Typography>
        )}
        <Typography color="text.secondary" sx={{ mt: 2, lineHeight: 1.8 }}>
          {orderNeedsShipping
            ? "உங்கள் ஆர்டர் உறுதிசெய்யப்பட்டது. அச்சு நூல்கள் உங்கள் முகவரிக்குப் பாதுகாப்பாக அனுப்பி வைக்கப்படும்."
            : "உங்கள் மின்னூல் (PDF) ஆர்டர் உறுதிசெய்யப்பட்டது. மின்னஞ்சல் மூலம் நூல் அனுப்பி வைக்கப்படும்."}
        </Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mt: 4, justifyContent: "center" }}>
          <Button variant="contained" size="large" onClick={() => navigate("/profile")}>
            எனது ஆர்டர்களைப் பார்க்க
          </Button>
          <Button variant="outlined" size="large" onClick={() => navigate("/books")}>
            தொடர்ந்து வாங்குங்கள்
          </Button>
        </Stack>
      </Paper>
    </Container>
  );
  if (!cart || cart.cartItems.length === 0) return <Container maxWidth="sm" sx={{ py: 12, textAlign: "center" }}><Typography variant="h3" sx={{ fontWeight: 800 }}>உங்கள் வாங்கும் கூடை காலியாக உள்ளது</Typography><Button variant="contained" sx={{ mt: 3 }} onClick={() => navigate("/books")}>நூல்களைப் பாருங்கள்</Button></Container>;

  const fields: [keyof AddressInput, string][] = [["fullName", "முழுப் பெயர்"], ["phone", "10 இலக்க தொலைபேசி எண்"], ["addressLine1", "முகவரி வரி 1"], ["addressLine2", "முகவரி வரி 2 (விருப்பம்)"], ["city", "நகரம்"], ["state", "மாநிலம்"], ["postalCode", "6 இலக்க அஞ்சல் குறியீடு"], ["country", "நாடு"]];
  return (
    <Container maxWidth="lg" sx={{ py: { xs: 4, md: 7 } }}>
      <Typography variant="overline" color="secondary.dark" sx={{ fontWeight: 800 }}>பாதுகாப்பான கட்டணம்</Typography>
      <Typography component="h1" sx={{ fontSize: { xs: 26, md: 34 }, fontWeight: 750, lineHeight: 1.7, mb: 4 }}>உங்கள் ஆர்டரை நிறைவு செய்யுங்கள்</Typography>
      {error && <Alert severity="error" onClose={() => setError("")} sx={{ mb: 3 }}>{error}</Alert>}
      {!needsShipping && <Alert severity="info" sx={{ mb: 3 }}>மின்னூல்களுக்கு விநியோக முகவரியும் கட்டணமும் தேவையில்லை.</Alert>}
      <Grid container spacing={4}>
        <Grid size={{ xs: 12, lg: 8 }}><Stack spacing={3}>
          {needsShipping && <Paper elevation={0} sx={{ p: { xs: 3, md: 4 }, borderRadius: 4, border: `1px solid ${surfaces.border}` }}>
            <Stack direction="row" sx={{ mb: 3, justifyContent: "space-between", alignItems: "center" }}><Typography variant="h5" sx={{ fontWeight: 800 }}>விநியோக முகவரி</Typography><Button disabled={paying || savingAddress} startIcon={<AddLocationAltOutlinedIcon />} onClick={() => { setAddressErrors({}); setEditingAddressId(""); setForm({ ...emptyAddress, isDefault: addresses.length === 0 }); setShowForm(true); }}>புதிய முகவரி</Button></Stack>
            {!showForm && <RadioGroup aria-label="விநியோக முகவரி" value={selectedAddressId} onChange={event => setSelectedAddressId(event.target.value)}><Grid container spacing={2}>{addresses.map((address) => <Grid key={address._id} size={{ xs: 12, md: 6 }}><Paper variant="outlined" onClick={() => { if (!paying) setSelectedAddressId(address._id); }} sx={{ p: 2.5, height: "100%", cursor: "pointer", borderWidth: 2, borderColor: selectedAddressId === address._id ? "primary.main" : "divider" }}><FormControlLabel value={address._id} control={<Radio disabled={paying} checked={selectedAddressId === address._id} />} label={<Typography sx={{ fontWeight: 800 }}>{address.fullName}</Typography>} /><Typography variant="body2" color="text.secondary" sx={{ pl: 4 }}>{address.addressLine1}{address.addressLine2 ? `, ${address.addressLine2}` : ""}<br />{address.city}, {address.state} {address.postalCode}<br />{address.phone}</Typography><Stack direction="row" sx={{ mt: 1.5, pl: 3.5 }}><Tooltip title="திருத்து"><IconButton aria-label="முகவரியைத் திருத்து" disabled={paying || savingAddress} size="small" onClick={(event) => { event.stopPropagation(); editAddress(address); }}><EditOutlinedIcon fontSize="small" /></IconButton></Tooltip><Tooltip title="நீக்கு"><IconButton aria-label="முகவரியை நீக்கு" size="small" color="error" onClick={(event) => { event.stopPropagation(); setDeletingAddressId(address._id); }}><DeleteOutlinedIcon fontSize="small" /></IconButton></Tooltip></Stack></Paper></Grid>)}</Grid></RadioGroup>}
            {showForm && <Grid container spacing={2}>{fields.map(([field, label]) => <Grid key={field} size={{ xs: 12, sm: field.startsWith("addressLine") ? 12 : 6 }}><TextField fullWidth disabled={savingAddress || paying} error={Boolean(addressErrors[field])} helperText={addressErrors[field]} slotProps={{ htmlInput: { inputMode: field === "phone" || field === "postalCode" ? "numeric" : "text", maxLength: field === "phone" ? 10 : field === "postalCode" ? 6 : undefined } }} required={field !== "addressLine2"} label={label} value={String(form[field] ?? "")} onChange={(event) => handleAddressChange(field, field === "phone" ? event.target.value.replace(/\D/g, "").slice(0, 10) : field === "postalCode" ? event.target.value.replace(/\D/g, "").slice(0, 6) : event.target.value)} /></Grid>)}<Grid size={{ xs: 12 }}><Stack direction="row" spacing={2}><Button variant="contained" disabled={savingAddress} onClick={handleSaveAddress}>{savingAddress ? "சேமிக்கப்படுகிறது…" : editingAddressId ? "முகவரியைப் புதுப்பிக்க" : "முகவரியைச் சேமிக்க"}</Button>{addresses.length > 0 && <Button disabled={savingAddress || paying} onClick={() => { setShowForm(false); setEditingAddressId(""); setForm(emptyAddress); }}>ரத்து செய்க</Button>}</Stack></Grid></Grid>}
          </Paper>}
          <Paper elevation={0} sx={{ p: { xs: 3, md: 4 }, borderRadius: 4, border: `1px solid ${surfaces.border}` }}><Typography variant="h5" sx={{ fontWeight: 800, mb: 3 }}>பொருள்கள்</Typography><Stack divider={<Divider flexItem />} spacing={2}>{cart.cartItems.map((item) => <Stack key={`${item.book._id}:${item.selectedFormat}`} direction="row" spacing={2}><Box component="img" src={(getBookImages(item.book)[0]?.url ? cloudinaryImageUrl(getBookImages(item.book)[0].url, 180) : undefined) || "/thooral-logo.jpeg"} onError={event => { event.currentTarget.onerror = null; if (!event.currentTarget.src.endsWith("/thooral-logo.jpeg")) event.currentTarget.src = "/thooral-logo.jpeg"; }} alt={item.book.title} loading="lazy" sx={{ width: 64, height: 82, objectFit: "contain", bgcolor: "#EFE9DD", borderRadius: 2 }} /><Box sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}><Typography sx={{ fontWeight: 800 }}>{item.book.title} ({formatLabel(item.selectedFormat)})</Typography><Typography variant="body2" color="text.secondary">{!item.book.isDiaryCalendar && `${item.book.author} · `}எண்ணிக்கை {item.quantity}</Typography></Box><Typography sx={{ fontWeight: 800 }}>₹{(formatPrice(item.book, item.selectedFormat) * item.quantity).toFixed(2)}</Typography></Stack>)}</Stack></Paper>
        </Stack></Grid>
        <Grid size={{ xs: 12, lg: 4 }}><Paper elevation={0} sx={{ p: 3, bgcolor: surfaces.subtle, borderRadius: 3, border: `1px solid ${surfaces.border}`, position: { lg: "sticky" }, top: 110 }}><Typography variant="h5" sx={{ fontWeight: 800 }}>ஆர்டர் சுருக்கம்</Typography><TextField fullWidth disabled={paying || couponApplying} error={Boolean(couponError)} label="சலுகைக் குறியீடு" value={couponCode} onChange={(event) => { setCouponCode(event.target.value.toUpperCase()); setCouponDiscount(0); setCouponMessage(""); }} sx={{ mt: 3 }} helperText={couponError || "சலுகைக் குறியீடு இருந்தால் உள்ளிடுங்கள்."} /><Button fullWidth variant="outlined" disabled={paying || couponApplying || !couponCode.trim()} onClick={() => void applyCouponCode()} sx={{ mt: 1.25 }}>{couponApplying ? "சரிபார்க்கிறது…" : "கூப்பனைப் பயன்படுத்து"}</Button>{couponMessage && <Alert severity="success" sx={{ mt: 1.5 }}>{couponMessage}</Alert>}<Stack spacing={1.5} sx={{ my: 3 }}><Stack direction="row" sx={{ justifyContent: "space-between" }}><Typography color="text.secondary">இடைத்தொகை</Typography><Typography>₹{subtotal.toFixed(2)}</Typography></Stack><Stack direction="row" sx={{ justifyContent: "space-between" }}><Typography color="text.secondary">விநியோகம்</Typography><Typography>{!needsShipping ? "தேவையில்லை" : estimatedShipping === 0 ? "இலவசம்" : `₹${estimatedShipping.toFixed(2)}`}</Typography></Stack>{effectiveMemberDiscount > 0 && <Stack direction="row" sx={{ justifyContent: "space-between" }}><Typography color="success.main">சந்தா உறுப்பினர் தள்ளுபடி</Typography><Typography color="success.main" sx={{ fontWeight: 800 }}>−₹{effectiveMemberDiscount.toFixed(2)}</Typography></Stack>}{effectiveCouponDiscount > 0 && <Stack direction="row" sx={{ justifyContent: "space-between" }}><Typography color="success.main">கூப்பன் தள்ளுபடி</Typography><Typography color="success.main" sx={{ fontWeight: 800 }}>−₹{effectiveCouponDiscount.toFixed(2)}</Typography></Stack>}<Divider /><Stack direction="row" sx={{ justifyContent: "space-between" }}><Typography variant="h6" sx={{ fontWeight: 800 }}>மதிப்பிடப்பட்ட மொத்தம்</Typography><Typography variant="h6" sx={{ fontWeight: 800 }}>₹{Math.max(0, subtotal + estimatedShipping - totalDiscount).toFixed(2)}</Typography></Stack></Stack><PolicyLinks /><FormControlLabel sx={{ alignItems: "flex-start", mb: 2 }} control={<Checkbox checked={policiesAccepted} disabled={paying} onChange={(event) => setPoliciesAccepted(event.target.checked)} />} label={<Typography variant="body2">விதிமுறைகள் மற்றும் வாங்குதல் கொள்கைகளை ஏற்கிறேன்; தனியுரிமைக் கொள்கையைப் படித்தேன்.</Typography>} /><Button fullWidth variant="contained" size="large" disabled={!policiesAccepted || paying || savingAddress || couponApplying || (needsShipping && (showForm || !selectedAddressId))} onClick={handlePayment} startIcon={paying ? <CircularProgress size={18} color="inherit" /> : <LockOutlinedIcon />}>{paying ? "கட்டணச் சாளரம் திறக்கப்படுகிறது…" : "Razorpay மூலம் பாதுகாப்பாகச் செலுத்துக"}</Button><Typography variant="caption" color="text.secondary" sx={{ display: "block", textAlign: "center", mt: 2 }}>{needsShipping && (showForm || !selectedAddressId) ? "தொடர்வதற்கு விநியோக முகவரியைச் சேமித்துத் தேர்ந்தெடுக்கவும்." : "கட்டணச் சாளரத்தில் தொகையைச் சரிபார்த்துச் செலுத்துங்கள்."}</Typography></Paper></Grid>
      </Grid>

      <Dialog open={Boolean(deletingAddressId)} onClose={() => setDeletingAddressId("")}>
        <DialogTitle sx={{ fontWeight: 850 }}>முகவரியை நீக்கவா?</DialogTitle>
        <DialogContent>
          <Typography>இந்த விநியோக முகவரியை நீக்க வேண்டுமா?</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeletingAddressId("")}>ரத்து</Button>
          <Button variant="contained" color="error" onClick={() => void removeAddress(deletingAddressId)}>
            நீக்கு
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default Checkout;
