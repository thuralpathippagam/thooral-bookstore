import { surfaces } from "../../design-system/theme/surfaces";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Alert, Avatar, Box, Button, CircularProgress, Collapse, Paper, Rating, Stack, TextField, Typography } from "@mui/material";
import RateReviewOutlinedIcon from "@mui/icons-material/RateReviewOutlined";
import { useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import type { RootState } from "../../store/store";
import { getBookReviews, saveBookReview, type ReviewsResponse } from "../../services/reviewService";
import { getErrorMessage } from "../../utils/getErrorMessage";

const ratingLabels = ["மதிப்பீட்டைத் தேர்ந்தெடுக்கவும்", "பிடிக்கவில்லை", "சுமார்", "நன்று", "மிக நன்று", "அருமை"];

const BookReviews = ({ bookId }: { bookId: string }) => {
  const user = useSelector((state: RootState) => state.auth.user);
  const navigate = useNavigate();
  const location = useLocation();
  const [data, setData] = useState<ReviewsResponse | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  const submitting = useRef(false);
  const alive = useRef(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const own = data?.reviews.find(review => review.user?._id === user?.id);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getBookReviews(bookId).then(result => {
      if (active) { setData(result); setLoadError(""); }
    }).catch(() => {
      if (active) setLoadError("மதிப்புரைகளை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [bookId, reload]);

  const openForm = () => {
    if (!user) {
      navigate("/login", { state: { from: { pathname: location.pathname, search: location.search, hash: "#book-reviews" } } });
      return;
    }
    setRating(own?.rating ?? null);
    setComment(own?.comment ?? "");
    setFormError("");
    setMessage("");
    setExpanded(true);
  };
  const closeForm = () => { setExpanded(false); trigger.current?.focus(); };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || submitting.current) return;
    if (!rating || comment.trim().length < 3) {
      setFormError("மதிப்பீட்டையும் குறைந்தது 3 எழுத்துகள் கொண்ட மதிப்புரையையும் உள்ளிடவும்.");
      return;
    }
    submitting.current = true;
    setSaving(true);
    setFormError("");
    try {
      await saveBookReview(bookId, rating, comment.trim());
      if (!alive.current) return;
      setMessage("உங்கள் மதிப்புரை சேமிக்கப்பட்டது. நன்றி!");
      closeForm();
      setLoading(true);
      setReload(value => value + 1);
    } catch (error: unknown) {
      if (alive.current) setFormError(getErrorMessage(error, "மதிப்புரையைச் சேமிக்க முடியவில்லை"));
    } finally {
      submitting.current = false;
      if (alive.current) setSaving(false);
    }
  };

  return <Box component="section" aria-labelledby="reviews-heading" sx={{ mt: { xs: 5, md: 7 }, pt: { xs: 4, md: 5 }, borderTop: "1px solid", borderColor: "divider" }}>
    <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 3 }}>
      <Box><Typography id="reviews-heading" component="h2" sx={{ fontSize: { xs: 20, md: 24 }, fontWeight: 750 }}>வாசகர் மதிப்புரைகள்</Typography><Typography sx={{ mt: 1, fontSize: 14, color: "text.secondary" }}>வாசித்த அனுபவத்தைப் பகிருங்கள்</Typography></Box>
      <Button ref={trigger} variant="outlined" startIcon={<RateReviewOutlinedIcon />} onClick={openForm} disabled={loading || saving || expanded} aria-expanded={Boolean(user && expanded)} aria-controls={user ? "review-form" : undefined} sx={{ minHeight: 44, borderRadius: 2, alignSelf: { xs: "flex-start", sm: "center" } }}>{user ? own ? "மதிப்புரையைத் திருத்துக" : "மதிப்புரை எழுதுக" : "உள்நுழைந்து மதிப்பிடுக"}</Button>
    </Stack>
    {message && <Alert severity="success" role="status" sx={{ mb: 3 }}>{message}</Alert>}
    {loadError && <Alert severity="error" sx={{ mb: 3 }} action={<Button color="inherit" disabled={loading} onClick={() => { setLoading(true); setReload(value => value + 1); }}>மீண்டும்</Button>}>{loadError}</Alert>}
    <Box sx={{ display: "grid", gridTemplateColumns: { md: "260px minmax(0, 1fr)" }, gap: { xs: 3, md: 4 }, alignItems: "start" }}>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3, bgcolor: surfaces.subtle, borderColor: surfaces.border }}>
        <Typography sx={{ fontSize: 14, color: "text.secondary", mb: 1 }}>வாசகர் மதிப்பீடு</Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: "baseline" }}><Typography sx={{ fontSize: 48, fontWeight: 750, lineHeight: 1.2, color: "primary.dark" }}>{data && data.reviewCount > 0 ? data.averageRating.toFixed(1) : "—"}</Typography><Typography color="text.secondary">/ 5</Typography></Stack>
        <Rating readOnly precision={0.1} value={data?.averageRating || 0} getLabelText={value => `5 இல் ${value} நட்சத்திரங்கள்`} sx={{ mt: 1.5 }} />
        <Typography sx={{ mt: 1, fontSize: 14, color: "text.secondary" }}>{data ? `${data.reviewCount} மதிப்புரைகள்` : loading ? "ஏற்றப்படுகிறது…" : "மதிப்பீடு கிடைக்கவில்லை"}</Typography>
      </Paper>
      <Box sx={{ minWidth: 0 }}>
        <Collapse in={Boolean(user && expanded)} unmountOnExit>
          <Paper id="review-form" component="form" onSubmit={submit} variant="outlined" sx={{ p: { xs: 2.5, sm: 3 }, mb: 3, borderRadius: 3, borderColor: "#D6DFF2" }}>
            <Typography component="h3" sx={{ fontSize: 17, fontWeight: 700, mb: 2 }}>உங்கள் வாசிப்பு அனுபவம்</Typography>
            <Stack spacing={1}><Typography id="review-rating-label" sx={{ fontSize: 14 }}>உங்கள் மதிப்பீடு *</Typography><Rating name="book-review-rating" value={rating} disabled={saving} onChange={(_, value) => setRating(value)} size="large" aria-labelledby="review-rating-label" getLabelText={value => `${value} நட்சத்திரங்கள் — ${ratingLabels[value]}`} /><Typography aria-live="polite" sx={{ fontSize: 13, color: "text.secondary" }}>{ratingLabels[rating || 0]}</Typography></Stack>
            <TextField required fullWidth multiline minRows={4} disabled={saving} label="உங்கள் மதிப்புரை" value={comment} onChange={event => setComment(event.target.value)} slotProps={{ htmlInput: { maxLength: 1000, minLength: 3 } }} helperText={`${comment.length} / 1000 · குறைந்தது 3 எழுத்துகள்`} sx={{ mt: 3 }} />
            {formError && <Alert severity="error" sx={{ mt: 2 }}>{formError}</Alert>}
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 2.5 }}><Button type="submit" variant="contained" disabled={saving} startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined} sx={{ minHeight: 44 }}>{saving ? "சேமிக்கப்படுகிறது…" : "மதிப்புரையைச் சேமிக்க"}</Button><Button disabled={saving} onClick={closeForm}>ரத்து செய்</Button></Stack>
          </Paper>
        </Collapse>
        {loading && <Stack role="status" direction="row" spacing={1.5} sx={{ py: 3, alignItems: "center" }}><CircularProgress size={22} /><Typography sx={{ fontSize: 14 }}>மதிப்புரைகள் ஏற்றப்படுகின்றன…</Typography></Stack>}
        {!loading && !loadError && data?.reviews.length === 0 && <Paper variant="outlined" sx={{ p: { xs: 3, sm: 5 }, textAlign: "center", borderRadius: 3, borderStyle: "dashed", bgcolor: "#FDFCFA" }}><RateReviewOutlinedIcon sx={{ fontSize: 40, color: "primary.main", mb: 1.5 }} /><Typography sx={{ fontSize: 16, fontWeight: 600 }}>இன்னும் மதிப்புரைகள் இல்லை</Typography><Typography sx={{ mt: 1, fontSize: 14, lineHeight: 1.9, color: "text.secondary" }}>முதல் மதிப்புரையை எழுதி உங்கள் வாசிப்பு அனுபவத்தைப் பகிருங்கள்.</Typography></Paper>}
        <Stack spacing={2}>{data?.reviews.map(review => <Paper component="article" key={review._id} variant="outlined" sx={{ p: { xs: 2.5, sm: 3 }, borderRadius: 3, borderColor: surfaces.border }}>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: "flex-start" }}><Avatar sx={{ width: 38, height: 38, bgcolor: surfaces.accent, color: "primary.main", fontSize: 16, fontWeight: 700 }}>{review.user?.name?.[0] || "வ"}</Avatar><Box sx={{ minWidth: 0, flex: 1 }}><Stack direction={{ xs: "column", sm: "row" }} spacing={0.5} sx={{ justifyContent: "space-between" }}><Typography sx={{ fontSize: 15, fontWeight: 700, overflowWrap: "anywhere" }}>{review.user?.name || "வாசகர்"}</Typography><Typography component="time" dateTime={review.updatedAt || review.createdAt} sx={{ fontSize: 12, color: "text.secondary", flexShrink: 0 }}>{new Date(review.updatedAt || review.createdAt).toLocaleDateString("ta-IN", { day: "numeric", month: "short", year: "numeric" })}</Typography></Stack><Rating readOnly size="small" value={review.rating} getLabelText={value => `5 இல் ${value} நட்சத்திரங்கள்`} sx={{ mt: 0.75 }} /></Box></Stack>
          <Typography sx={{ mt: 2, fontSize: 15, color: "text.secondary", lineHeight: 2, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{review.comment}</Typography>
        </Paper>)}</Stack>
        {data && data.reviewCount > data.reviews.length && <Typography sx={{ mt: 2, fontSize: 13, color: "text.secondary" }}>சமீபத்திய {data.reviews.length} மதிப்புரைகள் காட்டப்படுகின்றன.</Typography>}
      </Box>
    </Box>
  </Box>;
};
export default BookReviews;
