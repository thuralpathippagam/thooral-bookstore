import PageTitle from "../../components/PageTitle";
import { surfaces } from "../../design-system/theme/surfaces";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Alert, Box, Button, CircularProgress, Container, Link, Paper, Stack, TextField, Typography } from "@mui/material";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import api from "../../api/axios";
import { getSiteContent, type SiteContent } from "../../services/adminService";
import { getErrorMessage } from "../../utils/getErrorMessage";

const emptyForm = { name: "", email: "", subject: "", message: "" };
const Contact = () => {
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Partial<typeof emptyForm>>({});
  const [contact, setContact] = useState<SiteContent["footer"] | null>(null);
  const [detailsError, setDetailsError] = useState(false);
  const submitting = useRef(false);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    void getSiteContent().then(content => { if (active) setContact(content.footer); }).catch(() => { if (active) setDetailsError(true); });
    return () => { active = false; };
  }, []);
  useEffect(() => { if (sent || error) feedback.current?.focus(); }, [sent, error]);
  const update = (field: keyof typeof form) => (event: ChangeEvent<HTMLInputElement>) => {
    setForm(current => ({ ...current, [field]: event.target.value }));
    setErrors(current => ({ ...current, [field]: undefined }));
    setSent(false);
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting.current) return;
    const clean = { name: form.name.trim(), email: form.email.trim(), subject: form.subject.trim(), message: form.message.trim() };
    const next: Partial<typeof emptyForm> = {};
    if (!clean.name) next.name = "உங்கள் பெயரை உள்ளிடவும்";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)) next.email = "சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்";
    if (!clean.subject) next.subject = "செய்தியின் தலைப்பை உள்ளிடவும்";
    if (!clean.message) next.message = "உங்கள் செய்தியை உள்ளிடவும்";
    setErrors(next);
    if (Object.keys(next).length) {
      const field = event.currentTarget.elements.namedItem(Object.keys(next)[0]);
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    submitting.current = true;
    setLoading(true); setSent(false); setError("");
    try {
      await api.post("/contact", clean);
      setForm(emptyForm); setSent(true);
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError, "செய்தியை அனுப்ப முடியவில்லை. மீண்டும் முயற்சிக்கவும்."));
    } finally { submitting.current = false; setLoading(false); }
  };
  const phone = contact?.phone?.trim() || "";
  const showPhone = phone && phone.replace(/\D/g, "") !== "919876543210";
  const details = [
    { icon: <EmailOutlinedIcon />, title: "மின்னஞ்சல்", text: contact?.email, href: contact?.email ? `mailto:${contact.email.trim()}` : undefined },
    { icon: <PhoneOutlinedIcon />, title: "தொலைபேசி", text: showPhone ? phone : "", href: `tel:${phone.replace(/[^+\d]/g, "")}` },
    { icon: <AccessTimeOutlinedIcon />, title: "அலுவலக நேரம்", text: contact?.workingHours },
    { icon: <LocationOnOutlinedIcon />, title: "முகவரி", text: contact?.address },
  ].filter(item => item.text?.trim());
  return <Box>
    <Container maxWidth="lg" sx={{ py: { xs: 2.5, md: 3 } }}><PageTitle>எங்களைத் தொடர்புகொள்ளுங்கள்</PageTitle><Box sx={{ display: "grid", gridTemplateColumns: { md: "minmax(0, 0.8fr) minmax(0, 1.2fr)" }, gap: { xs: 2.5, md: 3 }, alignItems: "start" }}>
      <Box component="section" aria-labelledby="contact-details"><Typography id="contact-details" component="h2" sx={{ fontSize: 20, fontWeight: 700, mb: 2 }}>தொடர்பு விவரங்கள்</Typography><Typography sx={{ fontSize: 14, color: "text.secondary", lineHeight: 1.8, mb: 2 }}>உங்களுக்கு வசதியான வழியில் எங்களைத் தொடர்புகொள்ளுங்கள்.</Typography>
        {!contact && !detailsError && <Typography role="status" color="text.secondary">விவரங்கள் ஏற்றப்படுகின்றன…</Typography>}
        {detailsError && <Alert severity="info">தொடர்பு விவரங்களை இப்போது ஏற்ற முடியவில்லை. செய்திப் படிவத்தைப் பயன்படுத்தலாம்.</Alert>}
        <Stack spacing={1.5}>{details.map(({ icon, title, text, href }) => <Paper key={title} variant="outlined" sx={{ p: 1.75, borderColor: surfaces.border, borderRadius: 3, bgcolor: surfaces.subtle }}><Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}><Box sx={{ display: "flex", p: 1, bgcolor: surfaces.accent, color: "primary.main", borderRadius: 2 }}>{icon}</Box><Box sx={{ minWidth: 0 }}><Typography sx={{ fontSize: 14, fontWeight: 700, mb: 0.5 }}>{title}</Typography>{href ? <Link href={href} underline="hover" sx={{ fontSize: 14, lineHeight: 1.8, overflowWrap: "anywhere" }}>{text}</Link> : <Typography sx={{ fontSize: 14, lineHeight: 1.8, color: "text.secondary", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{text}</Typography>}</Box></Stack></Paper>)}</Stack>
      </Box>
      <Paper component="form" noValidate onSubmit={submit} aria-labelledby="contact-form-heading" aria-busy={loading} variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, borderColor: surfaces.border, borderRadius: 3, minWidth: 0 }}>
        <Typography id="contact-form-heading" component="h2" sx={{ fontSize: 20, fontWeight: 700 }}>எங்களுக்கு எழுதுங்கள்</Typography><Typography sx={{ mt: 1, mb: 2, fontSize: 14, lineHeight: 1.8, color: "text.secondary" }}>அனைத்து விவரங்களையும் நிரப்புங்கள். ஆர்டர் தொடர்பான கேள்விகளுக்கு ஆர்டர் எண்ணையும் குறிப்பிடுங்கள்.</Typography>
        {(sent || error) && <Box ref={feedback} tabIndex={-1} sx={{ mb: 2 }}>{sent ? <Alert severity="success" role="status">உங்கள் செய்தி பெறப்பட்டது. எங்களைத் தொடர்புகொண்டதற்கு நன்றி!</Alert> : <Alert severity="error">{error}</Alert>}</Box>}
        <Stack spacing={2}>
          <Box sx={{ display: "grid", gridTemplateColumns: { sm: "repeat(2, minmax(0, 1fr))" }, gap: 2 }}>
            <TextField required fullWidth name="name" autoComplete="name" disabled={loading} label="பெயர்" value={form.name} onChange={update("name")} error={Boolean(errors.name)} helperText={errors.name} slotProps={{ htmlInput: { maxLength: 100 } }} />
            <TextField required fullWidth name="email" autoComplete="email" type="email" disabled={loading} label="மின்னஞ்சல்" value={form.email} onChange={update("email")} error={Boolean(errors.email)} helperText={errors.email} slotProps={{ htmlInput: { maxLength: 254 } }} />
          </Box>
          <TextField required name="subject" disabled={loading} label="தலைப்பு" value={form.subject} onChange={update("subject")} error={Boolean(errors.subject)} helperText={errors.subject} slotProps={{ htmlInput: { maxLength: 200 } }} />
          <TextField required name="message" disabled={loading} multiline minRows={4} label="உங்கள் செய்தி" value={form.message} onChange={update("message")} error={Boolean(errors.message)} helperText={errors.message || `${form.message.length} / 3000 எழுத்துகள்`} slotProps={{ htmlInput: { maxLength: 3000 } }} />
          <Button type="submit" variant="contained" disabled={loading} startIcon={loading ? <CircularProgress size={18} color="inherit" /> : undefined} sx={{ minHeight: 44, borderRadius: 2 }}>{loading ? "அனுப்பப்படுகிறது…" : "செய்தியை அனுப்புக"}</Button>
        </Stack>
      </Paper>
    </Box></Container>
  </Box>;
};
export default Contact;
