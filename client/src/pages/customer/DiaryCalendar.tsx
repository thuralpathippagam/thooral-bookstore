import { useEffect, useState } from "react";
import { Alert, Box, Card, CardActionArea, CardContent, CircularProgress, Container, Grid, Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import PageTitle from "../../components/PageTitle";
import type { Book } from "../../services/bookService";
import { getDiaryCalendarBooks } from "../../services/bookService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import { formatPrice, regularPrice } from "../../utils/bookPricing";
import { getBookImages, cloudinaryImageUrl } from "../../utils/bookImages";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });

const DiaryCalendar = () => {
  const [products, setProducts] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getDiaryCalendarBooks()
      .then((items) => { if (active) setProducts(items); })
      .catch((loadError: unknown) => { if (active) setError(getErrorMessage(loadError, "நாட்குறிப்பு மற்றும் நாட்காட்டி விவரங்களை ஏற்ற முடியவில்லை")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <Container component="section" aria-labelledby="diary-calendar-heading" maxWidth="xl" sx={{ py: { xs: 3, md: 5 } }}>
      <Box id="diary-calendar-heading">
        <PageTitle>நாட்குறிப்பு & நாட்காட்டி (Diary & Calendar)</PageTitle>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {loading ? <Box role="status" aria-label="நாட்குறிப்பு & நாட்காட்டி ஏற்றப்படுகின்றன" sx={{ minHeight: 300, display: "grid", placeItems: "center" }}><CircularProgress /></Box> : products.length === 0 ? (
        <Typography color="text.secondary">நாட்குறிப்பு மற்றும் நாட்காட்டி படைப்புகள் விரைவில் இங்கே இடம்பெறும்.</Typography>
      ) : (
        <Grid container spacing={2.5}>
          {products.map((product) => {
            const price = formatPrice(product, product.bookType === "ebook" ? "ebook" : "physical");
            const basePrice = regularPrice(product, product.bookType === "ebook" ? "ebook" : "physical") ?? price;
            return (
              <Grid key={product._id} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
                <Card elevation={0} sx={{ height: "100%", border: "1px solid", borderColor: "divider", borderRadius: 3 }}>
                  <CardActionArea component={RouterLink} to={`/diary-calendar/${product.slug}`} sx={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
                    <Box component="img" src={(getBookImages(product)[0]?.url ? cloudinaryImageUrl(getBookImages(product)[0].url, 480) : undefined) || "/thooral-logo.jpeg"} alt={product.title} loading="lazy" decoding="async" sx={{ width: "100%", aspectRatio: "3 / 4", objectFit: "contain", bgcolor: "grey.50" }} />
                    <CardContent sx={{ width: "100%" }}>
                      <Typography component="h2" variant="h6" sx={{ fontWeight: 800 }}>{product.title}</Typography>
                      <Typography color="text.secondary" sx={{ mt: 1, whiteSpace: "pre-line", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{product.description}</Typography>
                      <Box sx={{ display: "flex", gap: 1, alignItems: "baseline", mt: 1.5 }}>
                        <Typography sx={{ fontWeight: 800, color: "primary.dark" }}>{money.format(price)}</Typography>
                        {price < basePrice && <Typography component="del" variant="body2" color="text.secondary">{money.format(basePrice)}</Typography>}
                      </Box>
                    </CardContent>
                  </CardActionArea>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}
    </Container>
  );
};

export default DiaryCalendar;
