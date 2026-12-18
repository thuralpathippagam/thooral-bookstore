import { Link as RouterLink, useLocation } from "react-router-dom";
import PasswordInput from "../../components/common/PasswordInput";
import PolicyLinks from "../../components/PolicyLinks";
import { useState, type FormEvent } from "react";
import { Alert, Box, Button, Link, Stack, TextField, Typography } from "@mui/material";
import AuthSuccess from "../../components/common/AuthSuccess";
import { registerUser, resendVerification, verifyRegistrationOtp } from "../../services/authService";
import { getErrorMessage } from "../../utils/getErrorMessage";

const Register = () => {
  const location = useLocation();
  const [completed, setCompleted] = useState(false);

  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirmPassword: "" });
  const [otp, setOtp] = useState(""); const [verification, setVerification] = useState(false); const [loading, setLoading] = useState(false); const [error, setError] = useState(""); const [message, setMessage] = useState("");
  const change = (name: keyof typeof form, value: string) => setForm((current) => ({ ...current, [name]: value }));
  const submit = async (event: FormEvent) => { event.preventDefault(); if (form.password !== form.confirmPassword) { setError("கடவுச்சொற்கள் பொருந்தவில்லை"); return; } try { setLoading(true); setError(""); const result = await registerUser({ name: form.name, email: form.email, phone: form.phone, password: form.password }); setVerification(true); setMessage(result.message || "மின்னஞ்சலுக்கு அனுப்பப்பட்ட 6 இலக்கக் குறியீட்டை உள்ளிடுங்கள்."); } catch (e: unknown) { setError(getErrorMessage(e, "பதிவு செய்ய முடியவில்லை")); } finally { setLoading(false); } };
  const verify = async () => { try { setLoading(true); setError(""); await verifyRegistrationOtp(form.email, otp); setCompleted(true); setOtp(""); setForm((current) => ({ ...current, password: "", confirmPassword: "" })); } catch (e: unknown) { setError(getErrorMessage(e, "குறியீட்டைச் சரிபார்க்க முடியவில்லை")); } finally { setLoading(false); } };
  const resend = async () => { try { setLoading(true); setError(""); const result = await resendVerification(form.email); setMessage(result.message); } catch (e: unknown) { setError(getErrorMessage(e, "குறியீட்டை மீண்டும் அனுப்ப முடியவில்லை")); } finally { setLoading(false); } };
  if (completed) return <AuthSuccess title="கணக்கு உருவாக்கப்பட்டது!" description="உங்கள் மின்னஞ்சல் உறுதிசெய்யப்பட்டது. இப்போது உள்நுழைந்து உங்கள் வாசிப்புப் பயணத்தைத் தொடங்குங்கள்." />;
  if (verification) return <Stack spacing={2.5}>
    <Box>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 800, fontSize: { xs: "1.7rem", md: "1.9rem" }, lineHeight: 1.2, color: "primary.dark" }}>மின்னஞ்சலை உறுதிசெய்யுங்கள்</Typography>
      <Typography color="text.secondary" sx={{ mt: 1, fontSize: 14, lineHeight: 1.8 }}>உங்கள் மின்னஞ்சலுக்கு அனுப்பப்பட்ட குறியீட்டை உள்ளிடுங்கள்.</Typography>
    </Box>
    {message && <Alert severity="info" sx={{ borderRadius: 2 }}>{message}</Alert>}
    {error && <Alert severity="error" sx={{ borderRadius: 2 }}>{error}</Alert>}
    <TextField label="6 இலக்க OTP" value={otp} autoComplete="one-time-code" disabled={loading} slotProps={{ htmlInput: { maxLength: 6, inputMode: "numeric", pattern: "[0-9]{6}" } }} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, backgroundColor: "rgba(255,255,255,0.7)", letterSpacing: "0.25em" } }} />
    <Button variant="contained" size="large" fullWidth disabled={loading || otp.length !== 6} onClick={() => void verify()} sx={{ borderRadius: 2, py: 1.2 }}>{loading ? "சரிபார்க்கப்படுகிறது…" : "உறுதிசெய்க"}</Button>
    <Button disabled={loading} onClick={() => void resend()} sx={{ fontWeight: 700 }}>குறியீட்டை மீண்டும் அனுப்புக</Button>
  </Stack>;
  return <Box component="form" onSubmit={submit} sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
    <Box>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 800, fontSize: { xs: "1.7rem", md: "1.9rem" }, lineHeight: 1.2, color: "primary.dark" }}>புதிய கணக்கு</Typography>
      <Typography color="text.secondary" sx={{ mt: 1, mb: 1, fontSize: 14, lineHeight: 1.8 }}>தூறல் பதிப்பக வாசகர் குடும்பத்தில் இணையுங்கள்.</Typography>
    </Box>
    {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
    <Stack spacing={2} sx={{ "@media (min-width: 1200px)": { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", "& > *": { gridColumn: "1 / -1", minWidth: 0 }, "& > :nth-child(1), & > :nth-child(2)": { gridColumn: "auto" } } }}>
      <TextField required disabled={loading} name="name" autoComplete="name" label="முழுப் பெயர்" value={form.name} onChange={(e) => change("name", e.target.value)} sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, backgroundColor: "rgba(255,255,255,0.7)" } }} />
      <TextField required disabled={loading} name="email" autoComplete="email" type="email" label="மின்னஞ்சல்" value={form.email} onChange={(e) => change("email", e.target.value)} sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, backgroundColor: "rgba(255,255,255,0.7)" } }} />
      <TextField required disabled={loading} name="phone" type="tel" autoComplete="tel-national" label="10 இலக்க கைபேசி எண்" value={form.phone} slotProps={{ htmlInput: { maxLength: 10, inputMode: "numeric", pattern: "[0-9]{10}" } }} onChange={(e) => change("phone", e.target.value.replace(/\D/g, ""))} sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, backgroundColor: "rgba(255,255,255,0.7)" } }} />
      <PasswordInput required disabled={loading} autoComplete="new-password" label="கடவுச்சொல்" helperText="குறைந்தது 8 எழுத்துகள்; பெரிய, சிறிய எழுத்து மற்றும் எண் தேவை" value={form.password} onChange={(e) => change("password", e.target.value)} sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, backgroundColor: "rgba(255,255,255,0.7)" } }} />
      <PasswordInput required disabled={loading} autoComplete="new-password" label="கடவுச்சொல்லை மீண்டும் உள்ளிடுக" value={form.confirmPassword} onChange={(e) => change("confirmPassword", e.target.value)} sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, backgroundColor: "rgba(255,255,255,0.7)" } }} />
      <Box sx={{ "& .MuiTypography-body2": { fontSize: 11, lineHeight: 1.8 } }}><PolicyLinks account /></Box>
      <Button type="submit" variant="contained" size="large" disabled={loading} sx={{ borderRadius: 2, py: 1.2, fontSize: 15 }}>{loading ? "பதிவு செய்யப்படுகிறது…" : "கணக்கு உருவாக்குக"}</Button>
      <Typography variant="body2" sx={{ textAlign: "center", color: "text.secondary" }}>ஏற்கனவே கணக்கு உள்ளதா? <Link component={RouterLink} to="/login" state={location.state} sx={{ color: "primary.main", fontWeight: 700 }}>உள்நுழைக</Link></Typography>
    </Stack>
  </Box>;
};
export default Register;
