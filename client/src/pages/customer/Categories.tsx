import PageTitle from "../../components/PageTitle";
import { surfaces } from "../../design-system/theme/surfaces";
import { useEffect, useState } from "react";
import { Alert, Box, Button, Container, Paper, Skeleton, Stack, Typography } from "@mui/material";
import AutoStoriesOutlinedIcon from "@mui/icons-material/AutoStoriesOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { Link } from "react-router-dom";
import { getCategories, type Category } from "../../services/categoryService";

const CategoryCard = ({ category }: { category: Category }) => {
  const [failedImage, setFailedImage] = useState<string>();
  return <Paper component={Link} to={`/books?category=${encodeURIComponent(category._id)}`} variant="outlined" sx={{ display: "flex", flexDirection: "column", height: "100%", minWidth: 0, overflow: "hidden", borderRadius: 3, borderColor: surfaces.border, textDecoration: "none", color: "text.primary", transition: "border-color 180ms ease, box-shadow 180ms ease", "&:hover": { borderColor: "primary.main", boxShadow: "0 6px 20px rgba(23,37,84,.08)" }, "&:focus-visible": { outline: "3px solid", outlineColor: "primary.main", outlineOffset: 3 }, "@media (prefers-reduced-motion: reduce)": { transition: "none" } }}>
    <Box sx={{ aspectRatio: "16 / 9", bgcolor: "#F3EFE5", display: "grid", placeItems: "center", overflow: "hidden" }}>
      {category.image && failedImage !== category.image ? <Box component="img" src={category.image} alt="" loading="lazy" decoding="async" onError={() => setFailedImage(category.image)} sx={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <AutoStoriesOutlinedIcon aria-hidden="true" sx={{ fontSize: 60, color: "primary.main", opacity: 0.7 }} />}
    </Box>
    <Box sx={{ p: { xs: 2.5, md: 3 }, display: "flex", flexDirection: "column", flex: 1 }}>
      <Typography component="h2" sx={{ fontSize: 21, fontWeight: 700, lineHeight: 1.7, overflowWrap: "anywhere" }}>{category.name}</Typography>
      <Typography sx={{ mt: 1, mb: 2.5, fontSize: 14, lineHeight: 1.9, color: "text.secondary", overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{category.description || "இந்த வகையில் உள்ள நூல்களைப் பாருங்கள்."}</Typography>
      <Stack direction="row" spacing={1} sx={{ mt: "auto", alignItems: "center", color: "primary.main" }}><Typography component="span" sx={{ fontSize: 14, fontWeight: 600 }}>நூல்களைப் பார்க்க</Typography><ArrowForwardRoundedIcon sx={{ fontSize: 18 }} /></Stack>
    </Box>
  </Paper>;
};
const Categories = () => {
  const [items, setItems] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    void getCategories().then(data => { if (active) { setItems(data); setError(""); } }).catch(() => { if (active) setError("நூல் வகைகளை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்."); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [retry]);
  return <Box>
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 4 } }}><PageTitle>நூல் வகைகள்</PageTitle>
      {loading ? <Box role="status" aria-label="நூல் வகைகள் ஏற்றப்படுகின்றன"><Box aria-hidden="true" sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)", md: "repeat(3, 1fr)" }, gap: 3 }}>{Array.from({ length: 6 }, (_, index) => <Paper key={index} variant="outlined" sx={{ borderRadius: 3, overflow: "hidden" }}><Skeleton variant="rectangular" animation={false} sx={{ aspectRatio: "16 / 9", height: "auto" }} /><Box sx={{ p: 3 }}><Skeleton animation={false} width="65%" height={32} /><Skeleton animation={false} /><Skeleton animation={false} width="80%" /></Box></Paper>)}</Box></Box> : error ? <Alert severity="error" action={<Button color="inherit" onClick={() => { setLoading(true); setRetry(value => value + 1); }}>மீண்டும்</Button>}>{error}</Alert> : items.length === 0 ? <Paper variant="outlined" sx={{ p: { xs: 3, md: 5 }, textAlign: "center", borderRadius: 3, borderColor: surfaces.border, bgcolor: surfaces.subtle }}><AutoStoriesOutlinedIcon sx={{ fontSize: 48, color: "primary.main", mb: 2 }} /><Typography sx={{ fontSize: 20, fontWeight: 700 }}>நூல் வகைகள் விரைவில் சேர்க்கப்படும்</Typography><Typography sx={{ mt: 1, mb: 3, color: "text.secondary", lineHeight: 1.9 }}>இப்போது எங்கள் அனைத்து நூல்களையும் பார்வையிடலாம்.</Typography><Button component={Link} to="/books" variant="contained" sx={{ minHeight: 44 }}>அனைத்து நூல்கள்</Button></Paper> : <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" }, gap: 3 }}>{items.map(category => <CategoryCard key={category._id} category={category} />)}</Box>}
    </Container>
  </Box>;
};
export default Categories;
