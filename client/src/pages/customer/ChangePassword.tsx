import { surfaces } from "../../design-system/theme/surfaces";
import { useRef, useState, type FormEvent } from "react";
import { Alert, Box, Button, CircularProgress, Container, IconButton, InputAdornment, Paper, Stack, TextField, Typography } from "@mui/material";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import { Link } from "react-router-dom";
import { changePassword } from "../../services/authService";
import { getErrorMessage } from "../../utils/getErrorMessage";

const ChangePassword = () => {
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [visible, setVisible] = useState({ current: false, next: false, confirm: false });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const busy = useRef(false);
  const requirements = [[form.next.length >= 8, "குறைந்தது 8 எழுத்துகள்"], [/[A-Z]/.test(form.next), "பெரிய ஆங்கில எழுத்து"], [/[a-z]/.test(form.next), "சிறிய ஆங்கில எழுத்து"], [/[0-9]/.test(form.next), "எண்"], [/[^A-Za-z0-9]/.test(form.next), "சிறப்புக் குறியீடு"]] as const;
  const mismatch = Boolean(form.confirm && form.next !== form.confirm);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy.current) return;
    setMessage(""); setError("");
    if (!requirements.every(([valid]) => valid) || form.next !== form.confirm) { setError("கடவுச்சொல் விதிகளைச் சரிபார்த்து, பொருந்தும் கடவுச்சொற்களை உள்ளிடவும்."); return; }
    busy.current = true; setLoading(true);
    try { await changePassword(form.current, form.next); setForm({ current: "", next: "", confirm: "" }); setVisible({ current: false, next: false, confirm: false }); setMessage("கடவுச்சொல் வெற்றிகரமாக மாற்றப்பட்டது"); }
    catch (e: unknown) { setError(getErrorMessage(e, "கடவுச்சொல்லை மாற்ற முடியவில்லை")); }
    finally { busy.current = false; setLoading(false); }
  };
  return <Container maxWidth="sm" sx={{ py: { xs: 4, md: 6 } }}><Button component={Link} to="/profile" sx={{ mb: 2 }}>சுயவிவரத்திற்குத் திரும்புக</Button><Paper component="form" onSubmit={submit} variant="outlined" sx={{ p: { xs: 3, sm: 4 }, borderColor: surfaces.border, borderRadius: 3 }}><Box sx={{ mb: 3 }}><Typography component="h1" sx={{ fontSize: { xs: 25, sm: 30 }, fontWeight: 750, color: "primary.dark" }}>கடவுச்சொல் மாற்றம்</Typography><Typography sx={{ mt: 1.5, color: "text.secondary", lineHeight: 1.9, fontSize: 14 }}>உங்கள் கணக்கிற்குப் புதிய கடவுச்சொல்லை அமைக்கவும்.</Typography></Box>{error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}{message && <Alert severity="success" role="status" sx={{ mb: 2 }}>{message}</Alert>}<Stack spacing={2.5}>
    {([['current', 'தற்போதைய கடவுச்சொல்'], ['next', 'புதிய கடவுச்சொல்'], ['confirm', 'புதிய கடவுச்சொல்லை மீண்டும் உள்ளிடுக']] as const).map(([key, label]) => <Box key={key}><TextField fullWidth required disabled={loading} label={label} type={visible[key] ? "text" : "password"} autoComplete={key === "current" ? "current-password" : "new-password"} value={form[key]} error={key === "confirm" && mismatch} helperText={key === "confirm" && mismatch ? "புதிய கடவுச்சொற்கள் பொருந்தவில்லை" : undefined} onChange={event => { setForm(current => ({ ...current, [key]: event.target.value })); setMessage(""); setError(""); }} slotProps={{ input: { endAdornment: <InputAdornment position="end"><IconButton type="button" disabled={loading} aria-label={`${label} ${visible[key] ? "மறைக்க" : "காட்டுக"}`} aria-pressed={visible[key]} onMouseDown={event => event.preventDefault()} onClick={() => setVisible(current => ({ ...current, [key]: !current[key] }))}>{visible[key] ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}</IconButton></InputAdornment> } }} />{key === "next" && <Box component="ul" sx={{ mt: 1.5, mb: 0, pl: 2.5, bgcolor: surfaces.subtle, py: 1.5, borderRadius: 2 }}>{requirements.map(([valid, text]) => <Typography component="li" key={text} sx={{ fontSize: 13, lineHeight: 1.9, color: form.next && valid ? "success.dark" : "text.secondary" }}>{form.next && valid ? "✓ " : ""}{text}</Typography>)}</Box>}</Box>)}
    <Button type="submit" variant="contained" disabled={loading} startIcon={loading ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ minHeight: 48 }}>{loading ? "மாற்றப்படுகிறது…" : "கடவுச்சொல்லை மாற்றுக"}</Button>
  </Stack></Paper></Container>;
};
export default ChangePassword;
