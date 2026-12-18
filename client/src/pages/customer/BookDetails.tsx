import { surfaces } from "../../design-system/theme/surfaces";
import { defaultFormat, formatPrice, regularPrice, type BookFormat } from "../../utils/bookPricing";
import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Link as RouterLink, useLocation, useNavigate, useParams } from "react-router-dom";
import { Alert, Box, Breadcrumbs, Button, Chip, CircularProgress, Container, Divider, IconButton, Link, Paper, Rating, Stack, TextField, Typography } from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded";
import ShoppingBagOutlinedIcon from "@mui/icons-material/ShoppingBagOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import type { RootState } from "../../store/store";
import { addToCart, addToGuestCart } from "../../services/cartService";
import { getBookById, getBookNotifyStatus, getBooks, subscribeBookNotify, type Book } from "../../services/bookService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import BookReviews from "../../components/books/BookReviews";
import BookGrid from "../../components/books/BookGrid";
import { getBookUrl } from "../../utils/bookUrl";
import BookImageGallery from "../../components/books/BookImageGallery";
import { getBookImages } from "../../utils/bookImages";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
const formats = { physical: "அச்சு நூல்", ebook: "மின்னூல்", both: "அச்சு & மின்னூல்" };
const productPath = (book: Book) => book.isDiaryCalendar ? `/diary-calendar/${book.slug}` : getBookUrl(book);

const BookDetailsContent = ({ id }: { id?: string }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector((state: RootState) => state.auth.user);
  const [book, setBook] = useState<Book | null>(null);
  const [relatedBooks, setRelatedBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<"cart" | "buy" | null>(null);
  const [cartMessage, setCartMessage] = useState("");
  const [cartError, setCartError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [selectedFormat, setSelectedFormat] = useState<BookFormat>("physical");
  const [notifyEmail, setNotifyEmail] = useState("");
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifySubscribed, setNotifySubscribed] = useState(false);
  const [notifyMessage, setNotifyMessage] = useState("");
  const [notifyError, setNotifyError] = useState("");
  const submitting = useRef(false);

  useEffect(() => {
    if (!book?._id || !book.isUpcoming) return;
    let active = true;
    const savedGuestEmail = (() => {
      try {
        return localStorage.getItem(`thooral_notify_${book._id}`) || "";
      } catch {
        return "";
      }
    })();
    const emailToCheck = user?.email || savedGuestEmail;
    if (!emailToCheck) return;
    void getBookNotifyStatus(book._id, emailToCheck)
      .then((res) => {
        if (active && res.subscribed) {
          setNotifySubscribed(true);
          if (res.email) setNotifyEmail(res.email);
          setNotifyMessage("இந்த நூல் வெளியிடப்படும்போது உங்களுக்கு மின்னஞ்சல் மூலம் அறிவிக்கப்படும்.");
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [book?._id, book?.isUpcoming, user?.email]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (!id) throw new Error("நூல் கிடைக்கவில்லை");
        const data = await getBookById(id);
        if (active) {
          setBook(data);
          setSelectedFormat(defaultFormat(data));
        }
        if (data.category?._id && !data.isDiaryCalendar) {
          const related = await getBooks({ category: data.category._id, limit: 6 }).catch(() => null);
          if (active && related) {
            setRelatedBooks(related.books.filter((item) => item._id !== data._id).slice(0, 5));
          }
        }
      } catch (error: unknown) {
        if (active) setError(getErrorMessage(error, "நூல் விவரங்களை ஏற்ற முடியவில்லை"));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    if (!book) return;
    const pathname = productPath(book);
    if (location.pathname !== pathname) {
      navigate({ pathname, search: location.search, hash: location.hash }, { replace: true, state: location.state });
    }
  }, [book, location, navigate]);

  useEffect(() => {
    if (!book) return;
    const previousTitle = document.title;
    document.title = `${book.title} | தூறல் பதிப்பகம்`;
    const canonicalUrl = new URL(productPath(book), window.location.origin).href;
    const canonical = document.createElement("link");
    canonical.rel = "canonical";
    canonical.href = canonicalUrl;
    document.head.appendChild(canonical);

    const jsonLd = document.createElement("script");
    jsonLd.type = "application/ld+json";
    jsonLd.text = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Book",
      name: book.title,
      author: book.author ? { "@type": "Person", name: book.author } : undefined,
      isbn: book.isbn || undefined,
      inLanguage: book.language || "ta",
      description: book.description,
      url: canonicalUrl,
      offers: {
        "@type": "Offer",
        priceCurrency: "INR",
        price: formatPrice(book, defaultFormat(book)),
        availability: book.isUpcoming ? "https://schema.org/PreOrder" : book.stock > 0 || book.bookType !== "physical" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      },
    });
    document.head.appendChild(jsonLd);
    return () => {
      document.title = previousTitle;
      canonical.remove();
      jsonLd.remove();
    };
  }, [book]);

  const purchase = async (action: "cart" | "buy") => {
    if (!book || book.isUpcoming || submitting.current || (selectedFormat !== "ebook" && book.stock <= 0)) return;
    submitting.current = true;
    setPending(action);
    setCartError("");
    setCartMessage("");
    try {
      if (user) await addToCart({ bookId: book._id, quantity, selectedFormat });
      else addToGuestCart(book, quantity, selectedFormat);
      if (action === "buy") navigate("/checkout");
      else setCartMessage("நூல் வாங்கும் கூடையில் சேர்க்கப்பட்டது");
    } catch (error: unknown) {
      setCartError(getErrorMessage(error, "நூலை வாங்கும் கூடையில் சேர்க்க முடியவில்லை"));
    } finally {
      submitting.current = false;
      setPending(null);
    }
  };

  if (loading) return <Box role="status" aria-label="நூல் விவரங்கள் ஏற்றப்படுகின்றன" sx={{ minHeight: 400, display: "grid", placeItems: "center" }}><CircularProgress /></Box>;
  if (error || !book) return <Container maxWidth="lg" sx={{ py: 5 }}><Alert severity="error">{error || "நூல் கிடைக்கவில்லை"}</Alert><Button component={RouterLink} to="/books" sx={{ mt: 2 }}>நூல்களுக்குத் திரும்புக</Button></Container>;

  const basePrice = regularPrice(book, selectedFormat) ?? 0;
  const currentPrice = formatPrice(book, selectedFormat);
  const hasDiscount = currentPrice < basePrice && basePrice > 0;
  const outOfStock = selectedFormat !== "ebook" && book.stock <= 0;
  const maxQuantity = selectedFormat === "ebook" ? 1 : Math.min(book.stock, 99);
  const images = getBookImages(book);
  const publisherLabel =
    book.publisher && /^(thooral\s+publishing|thooral\s+pathip+agam)$/i.test(book.publisher.trim())
      ? "தூறல் பதிப்பகம்"
      : book.publisher;
  const specs = book.isDiaryCalendar ? [] : [
    ["நூல் வகை", book.bookKind === "collection" ? "தொகுப்பு நூல்" : "தனி நூல்"],
    ["ஆசிரியர்", book.author], ["பதிப்பகம்", publisherLabel], ["மொழி", book.language],
    ["வகை", formats[book.bookType]], ["பக்கங்கள்", book.pages ? String(book.pages) : undefined], ["ISBN", book.isbn],
  ].filter(([, value]) => Boolean(value));

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
      <Breadcrumbs aria-label="பக்க வழிகாட்டி" sx={{ mb: 2, fontSize: 13, "& .MuiBreadcrumbs-ol": { flexWrap: "wrap" } }}>
        <Link component={RouterLink} to="/" underline="hover" color="text.secondary">முகப்பு</Link>
        <Link component={RouterLink} to={book.isDiaryCalendar ? "/diary-calendar" : "/books"} underline="hover" color="text.secondary">{book.isDiaryCalendar ? "நாட்குறிப்பு & நாட்காட்டி" : "நூல்கள்"}</Link>
        <Typography sx={{ fontSize: 12, maxWidth: { xs: 180, sm: 360 } }} noWrap>{book.title}</Typography>
      </Breadcrumbs>

      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 0.9fr) minmax(0, 1.1fr)" }, gap: { xs: 2, md: 4 }, alignItems: "start" }}>
        <BookImageGallery images={images} title={book.title} />

        <Stack useFlexGap spacing={1.25} sx={{ minWidth: 0 }}>
          <Box>
            <Stack direction="row" spacing={1} useFlexGap sx={{ mb: 1, alignItems: "center", flexWrap: "wrap", rowGap: 1 }}>
              {book.category && <Link component={RouterLink} to={`/books?category=${encodeURIComponent(book.category._id)}`} underline="hover" sx={{ fontSize: 12.5, fontWeight: 600 }}>{book.category.name}</Link>}
              {book.bookType !== "both" && <Chip size="small" label={book.bookType === "ebook" ? `${formats.ebook} (PDF)` : formats.physical} variant="outlined" sx={{ fontSize: 12, height: 28, borderColor: "#DED5C4" }} />}
            </Stack>
            <Typography component="h1" sx={{ fontSize: { xs: 20, md: 24 }, fontWeight: 750, lineHeight: 1.55, overflowWrap: "anywhere" }}>{book.title}</Typography>
            {!book.isDiaryCalendar && <Typography sx={{ mt: 0.5, fontSize: 14, color: "text.secondary" }}>{book.author}</Typography>}
            {!book.isDiaryCalendar && Boolean(book.reviewCount) && <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 0.75, alignItems: "center", flexWrap: "wrap" }}><Rating readOnly size="small" value={book.averageRating || 0} precision={0.1} /><Link href="#book-reviews" sx={{ fontSize: 12.5 }}>{book.reviewCount} மதிப்புரைகள்</Link></Stack>}
          </Box>
          {book.isUpcoming && (
            <Alert severity="info">
              விரைவில் வெளிவரவுள்ளது
              {book.publicationDate
                ? ` — எதிர்பார்க்கப்படும் வெளியீட்டுத் தேதி: ${new Date(`${book.publicationDate}T00:00:00`).toLocaleDateString("ta-IN", { day: "numeric", month: "long", year: "numeric" })}`
                : " — வெளியீட்டுத் தேதி விரைவில் அறிவிக்கப்படும்"}
            </Alert>
          )}
          <Divider />
          {book.bookType === "both" && <Box>
            <Typography id="book-format-label" sx={{ fontSize: 14, fontWeight: 600, mb: 0.75 }}>நூல் வடிவத்தைத் தேர்வு செய்யுங்கள்</Typography>
            <Stack direction={{ xs: "column", sm: "row" }} useFlexGap spacing={1.25} role="group" aria-labelledby="book-format-label" sx={{ width: "100%", maxWidth: { sm: 440 } }}>
              {(["physical", "ebook"] as const).map(format => <Button key={format} aria-pressed={selectedFormat === format}
                variant="outlined" disabled={pending !== null || regularPrice(book, format) === undefined}
                onClick={() => { setSelectedFormat(format); setQuantity(1); setCartMessage(""); setCartError(""); }}
                sx={{ flex: 1, minWidth: 0, minHeight: 44, py: 1, px: 1.25, lineHeight: 1.6, flexDirection: "row", flexWrap: "wrap", gap: 0.75, borderRadius: 2, borderWidth: 2, borderColor: selectedFormat === format ? "primary.main" : "divider", bgcolor: selectedFormat === format ? surfaces.accent : "transparent", "&:hover": { borderWidth: 2 } }}>
                <Box component="span" sx={{ fontSize: 13, fontWeight: 700 }}>{format === "physical" ? formats.physical : `${formats.ebook} (PDF)`}</Box>
                <Box component="span" sx={{ fontSize: 13 }}>{regularPrice(book, format) === undefined ? "கிடைக்கவில்லை" : money.format(formatPrice(book, format))}</Box>
              </Button>)}
            </Stack>
          </Box>}
          <Box>
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: "baseline", flexWrap: "wrap" }}>
              <Typography sx={{ fontSize: 25, fontWeight: 750, color: "primary.dark", fontVariantNumeric: "tabular-nums" }}>{money.format(currentPrice)}</Typography>
              {hasDiscount && <Typography component="del" sx={{ color: "text.secondary", fontSize: 13 }}>{money.format(basePrice)}</Typography>}
              {hasDiscount && <Chip size="small" label={`${Math.round((1 - currentPrice / basePrice) * 100)}% OFF`} sx={{ bgcolor: "#FDF3E1", color: "#82520C", fontWeight: 700, fontSize: 11 }} />}
            </Stack>
            {hasDiscount && <Typography sx={{ mt: 0.5, fontSize: 12, color: "success.dark" }}>சேமிப்பு {money.format(basePrice - currentPrice)}</Typography>}
          </Box>

          <Box>
            <Stack useFlexGap spacing={1.25} sx={{ width: "100%", maxWidth: { sm: 440 } }}>
              <Stack useFlexGap spacing={1} sx={{ alignItems: "flex-start" }}>
              <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: "center" }}>
                {!book.isUpcoming && !outOfStock && <CheckCircleOutlineRoundedIcon sx={{ fontSize: 17, color: "success.main" }} />}
                <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: book.isUpcoming ? "text.secondary" : outOfStock ? "error.main" : "success.dark" }}>
                  {book.isUpcoming ? "விரைவில் வெளிவரும்" : outOfStock ? "கையிருப்பில் இல்லை" : selectedFormat === "ebook" ? "மின்னூல் (PDF) — கட்டண உறுதிப்படுத்தலுக்குப் பிறகு மின்னஞ்சல் மூலம் அனுப்பப்படும்" : "கையிருப்பில் உள்ளது"}
                </Typography>
              </Stack>
              {!book.isUpcoming && !outOfStock && selectedFormat !== "ebook" && <Stack direction="row" useFlexGap spacing={1.5} sx={{ alignItems: "center" }}>
                <Typography id="quantity-label" sx={{ fontSize: 13, fontWeight: 600, color: "text.secondary" }}>எண்ணிக்கை</Typography>
                <Stack direction="row" role="group" aria-labelledby="quantity-label" sx={{ alignItems: "center", p: 0.25, border: "1px solid", borderColor: "divider", borderRadius: 2, bgcolor: "background.paper", "& .MuiIconButton-root": { width: 44, height: 44, borderRadius: 1.5, color: "primary.main", "&:hover": { bgcolor: surfaces.accent }, "&.Mui-disabled": { color: "text.disabled", bgcolor: surfaces.subtle } } }}>
                  <IconButton aria-label="எண்ணிக்கையைக் குறைக்க" disabled={quantity <= 1 || pending !== null} onClick={() => setQuantity((value) => Math.max(1, value - 1))}><RemoveRoundedIcon sx={{ fontSize: 18 }} /></IconButton>
                  <Typography component="output" aria-live="polite" aria-atomic="true" aria-labelledby="quantity-label" sx={{ minWidth: 32, px: 0.5, textAlign: "center", fontSize: 15, fontWeight: 700, fontVariantNumeric: "tabular-nums", color: "primary.dark" }}>{quantity}</Typography>
                  <IconButton aria-label="எண்ணிக்கையை அதிகரிக்க" disabled={quantity >= maxQuantity || pending !== null} onClick={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}><AddRoundedIcon sx={{ fontSize: 18 }} /></IconButton>
                </Stack>
              </Stack>}
              </Stack>
              {book.isUpcoming ? (
                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    borderRadius: 2.5,
                    bgcolor: surfaces.subtle,
                    borderColor: surfaces.border,
                  }}
                >
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: "center" }}>
                      <NotificationsActiveOutlinedIcon sx={{ fontSize: 20, color: "primary.dark" }} />
                      <Typography sx={{ fontSize: 14, fontWeight: 700, color: "primary.dark" }}>
                        வெளியிடும்போது அறிவிப்பு பெறுங்கள்
                      </Typography>
                    </Stack>
                    {notifySubscribed ? (
                      <Alert severity="success" role="status" sx={{ py: 0.5 }}>
                        {notifyMessage || "இந்த நூல் வெளியிடப்படும்போது உங்களுக்கு மின்னஞ்சல் மூலம் அறிவிக்கப்படும்."}
                      </Alert>
                    ) : (
                      <Box
                        component="form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const trimmed = (notifyEmail || user?.email || "").trim().toLowerCase();
                          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
                            setNotifyError("சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.");
                            return;
                          }
                          setNotifyBusy(true);
                          setNotifyError("");
                          void subscribeBookNotify(book._id, {
                            email: trimmed,
                            format: book.bookType === "both" ? selectedFormat : book.bookType === "ebook" ? "ebook" : "physical",
                          })
                            .then((res) => {
                              setNotifySubscribed(true);
                              setNotifyMessage(res.message);
                              try {
                                localStorage.setItem(`thooral_notify_${book._id}`, trimmed);
                              } catch {
                                // ignore storage errors
                              }
                            })
                            .catch((err: unknown) => {
                              setNotifyError(getErrorMessage(err, "அறிவிப்பைப் பதிவு செய்ய முடியவில்லை."));
                            })
                            .finally(() => setNotifyBusy(false));
                        }}
                      >
                        {user?.email ? (
                          <Stack spacing={1}>
                            <Button
                              type="submit"
                              fullWidth
                              variant="contained"
                              disabled={notifyBusy}
                              startIcon={notifyBusy ? <CircularProgress size={16} color="inherit" /> : <NotificationsActiveOutlinedIcon />}
                              sx={{
                                minHeight: 44,
                                px: 2,
                                fontSize: 13.5,
                                fontWeight: 700,
                                borderRadius: 2,
                              }}
                            >
                              {notifyBusy ? "பதிவு செய்யப்படுகிறது…" : "எனக்கு அறிவிக்கவும்"}
                            </Button>
                            <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                              உங்கள் கணக்கு மின்னஞ்சலுக்கு ({user.email}) அறிவிப்பு அனுப்பப்படும்.
                            </Typography>
                          </Stack>
                        ) : (
                          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} useFlexGap>
                            <TextField
                              fullWidth
                              size="small"
                              type="email"
                              required
                              disabled={notifyBusy}
                              placeholder="உங்கள் மின்னஞ்சல் முகவரி"
                              slotProps={{ htmlInput: { "aria-label": "அறிவிப்புக்கான மின்னஞ்சல் முகவரி" } }}
                              value={notifyEmail}
                              onChange={(e) => {
                                setNotifyEmail(e.target.value);
                                if (notifyError) setNotifyError("");
                              }}
                              sx={{ bgcolor: "background.paper" }}
                            />
                            <Button
                              type="submit"
                              variant="contained"
                              disabled={notifyBusy}
                              startIcon={notifyBusy ? <CircularProgress size={16} color="inherit" /> : <NotificationsActiveOutlinedIcon />}
                              sx={{
                                flexShrink: 0,
                                minHeight: 40,
                                px: 2,
                                fontSize: 13,
                                fontWeight: 700,
                                borderRadius: 2,
                                whiteSpace: "nowrap",
                              }}
                            >
                              {notifyBusy ? "பதிவு செய்யப்படுகிறது…" : "எனக்கு அறிவிக்கவும்"}
                            </Button>
                          </Stack>
                        )}
                        {notifyError && <Alert severity="error" sx={{ mt: 1, py: 0.25 }}>{notifyError}</Alert>}
                      </Box>
                    )}
                  </Stack>
                </Paper>
              ) : (
                <Stack direction={{ xs: "column", sm: "row" }} useFlexGap spacing={1.25} aria-busy={pending !== null} sx={{ pt: 0.5, "& .MuiButton-root": { flex: 1, minWidth: 0, minHeight: 44, fontSize: 13, fontWeight: 700, px: 1.25, py: 1, borderRadius: 2, lineHeight: 1.6 } }}>
                  <Button fullWidth variant="outlined" disabled={pending !== null || outOfStock} onClick={() => void purchase("cart")} startIcon={pending === "cart" ? <CircularProgress size={18} color="inherit" /> : <ShoppingBagOutlinedIcon />} sx={{ bgcolor: "background.paper", borderColor: "primary.main", "&:hover": { bgcolor: surfaces.accent, borderColor: "primary.dark" } }}>{pending === "cart" ? "சேர்க்கப்படுகிறது…" : "வாங்கும் கூடையில் சேர்"}</Button>
                  <Button fullWidth variant="contained" disabled={pending !== null || outOfStock} onClick={() => void purchase("buy")} startIcon={pending === "buy" ? <CircularProgress size={18} color="inherit" /> : undefined} endIcon={pending === "buy" ? undefined : <ArrowForwardRoundedIcon />} sx={{ "&:hover": { bgcolor: "primary.dark", boxShadow: "0 4px 12px rgba(23,37,84,0.16)" } }}>{pending === "buy" ? "செயல்படுத்தப்படுகிறது…" : "இப்போது வாங்குக"}</Button>
                </Stack>
              )}
              {cartMessage && <Alert severity="success" role="status"><Box>{cartMessage}</Box><Link component={RouterLink} to="/cart" sx={{ fontSize: 12, fontWeight: 700 }}>வாங்கும் கூடையைப் பார்க்க</Link></Alert>}
              {cartError && <Alert severity="error">{cartError}</Alert>}
            </Stack>
          </Box>
        </Stack>
      </Box>

      <Box sx={{ mt: { xs: 3, md: 3 }, pt: 2.5, borderTop: "1px solid", borderColor: "divider", display: "grid", gridTemplateColumns: { md: "minmax(0, 1.2fr) minmax(0, 1fr)" }, gap: 2, alignItems: "start" }}>
        <Box component="section" aria-labelledby="book-description">
          <Typography id="book-description" component="h2" sx={{ fontSize: 20, fontWeight: 700, mb: 2 }}>{book.isDiaryCalendar ? "விளக்கம்" : "நூல் அறிமுகம்"}</Typography>
          <Typography sx={{ color: "text.secondary", fontSize: 14, lineHeight: 1.85, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{book.description || "இந்த நூலுக்கான விளக்கம் விரைவில் சேர்க்கப்படும்."}</Typography>
        </Box>
        {!book.isDiaryCalendar && <Paper component="section" aria-labelledby="book-specifications" variant="outlined" sx={{ p: 2, bgcolor: surfaces.subtle, borderColor: surfaces.border, borderRadius: 2 }}>
          <Typography id="book-specifications" component="h2" sx={{ fontSize: 18, fontWeight: 700, mb: 2 }}>நூல் விவரங்கள்</Typography>
          <Box component="dl" sx={{ m: 0 }}>{specs.map(([label, value]) => <Box key={label} sx={{ display: "grid", gridTemplateColumns: "minmax(90px, 1fr) minmax(0, 1.5fr)", gap: 1.5, py: 0.75, borderBottom: "1px solid", borderColor: "divider", "&:last-child": { borderBottom: 0, pb: 0 } }}><Typography component="dt" sx={{ fontSize: 14, color: "text.secondary" }}>{label}</Typography><Typography component="dd" sx={{ m: 0, fontSize: 14, fontWeight: 500, overflowWrap: "anywhere" }}>{value}</Typography></Box>)}</Box>
        </Paper>}
      </Box>

      {!book.isDiaryCalendar && <Box id="book-reviews" sx={{ scrollMarginTop: 180 }}><BookReviews bookId={book._id} /></Box>}

      {!book.isDiaryCalendar && relatedBooks.length > 0 && (
        <Box component="section" aria-labelledby="related-books-heading" sx={{ mt: { xs: 5, md: 7 }, pt: { xs: 4, md: 5 }, borderTop: "1px solid", borderColor: "divider" }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, mb: 3 }}>
            <Box>
              <Typography id="related-books-heading" component="h2" sx={{ fontSize: { xs: 20, md: 24 }, fontWeight: 750, color: "primary.dark" }}>
                இதே வகை நூல்கள் (மேலும் வாசிக்க)
              </Typography>
              <Typography sx={{ mt: 0.5, fontSize: 14, color: "text.secondary" }}>
                {book.category?.name ? `${book.category.name} வகையிலிருந்து தேர்ந்தெடுக்கப்பட்ட பிற நூல்கள்` : "உங்களுக்குப் பிடிக்கக்கூடிய பிற நூல்கள்"}
              </Typography>
            </Box>
            {book.category && (
              <Button component={RouterLink} to={`/books?category=${encodeURIComponent(book.category._id)}`} variant="outlined" endIcon={<ArrowForwardRoundedIcon />} sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}>
                அனைத்தையும் காண்க
              </Button>
            )}
          </Stack>
          <BookGrid books={relatedBooks} />
        </Box>
      )}
    </Container>
  );
};

const BookDetails = () => {
  const { id, slug } = useParams();
  const identifier = id || slug;
  return <BookDetailsContent key={identifier} id={identifier} />;
};

export default BookDetails;
