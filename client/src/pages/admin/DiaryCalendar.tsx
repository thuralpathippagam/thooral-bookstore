import { surfaces } from "../../design-system/theme/surfaces";
import { useEffect, useState } from "react";
import { Alert, Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, IconButton, MenuItem, Paper, Stack, TextField, Tooltip, Typography } from "@mui/material";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import type { Book } from "../../services/bookService";
import { createAdminDiaryCalendarProduct, deleteAdminDiaryCalendarProduct, getAdminDiaryCalendarProducts, updateAdminDiaryCalendarProduct, type ProductInput } from "../../services/adminService";
import { getCategories, type Category } from "../../services/categoryService";
import { getErrorMessage } from "../../utils/getErrorMessage";
import BookImageManager from "../../components/books/BookImageManager";
import { getBookImages, type BookImageSelection } from "../../utils/bookImages";
import { bookSlug } from "../../utils/bookUrl";

const blank: ProductInput = {
  bookKind: "single", searchAliases: "", title: "", slug: "", author: "Thooral Publishing",
  publisher: "தூறல் பதிப்பகம்", isbn: "", description: "", category: "", bookType: "physical",
  price: "", salePrice: "", pdfPrice: "", pdfSalePrice: "", stock: "0", language: "Tamil", pages: "",
  isFeatured: false, isNewLaunch: false, isUpcoming: false, isDiaryCalendar: true, publicationDate: "", isActive: true,
};
const makeSlug = (title: string) => {
  const slug = bookSlug(title);
  return slug || `diary-calendar-${Date.now()}`;
};

const DiaryCalendar = () => {
  const [products, setProducts] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<ProductInput>(blank);
  const [editing, setEditing] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState<Book | null>(null);
  const [images, setImages] = useState<BookImageSelection[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    const [items, categoryItems] = await Promise.all([getAdminDiaryCalendarProducts(), getCategories()]);
    setProducts(items);
    setCategories(categoryItems);
  };
  useEffect(() => {
    let active = true;
    void Promise.all([getAdminDiaryCalendarProducts(), getCategories()])
      .then(([items, categoryItems]) => {
        if (active) {
          setProducts(items);
          setCategories(categoryItems);
        }
      })
      .catch((loadError: unknown) => { if (active) setError(getErrorMessage(loadError, "Unable to load Diary & Calendar products")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const change = (field: keyof ProductInput, value: string | boolean) => setForm((current) => ({ ...current, [field]: value }));
  const startNew = () => {
    setEditing(null);
    setForm({ ...blank, slug: "" });
    setImages([]);
    setError("");
    setOpen(true);
  };
  const startEdit = (book: Book) => {
    setEditing(book);
    setForm({
      ...blank,
      title: book.title,
      slug: book.slug,
      description: book.description,
      category: book.category?._id || "",
      bookType: book.bookType,
      price: String(book.bookType === "ebook" ? book.pdfPrice ?? book.price : book.price),
      salePrice: String(book.bookType === "ebook" ? book.pdfSalePrice ?? book.salePrice ?? "" : book.salePrice ?? ""),
      pdfPrice: String(book.pdfPrice ?? ""),
      pdfSalePrice: String(book.pdfSalePrice ?? ""),
      stock: String(book.stock),
      isActive: book.isActive ?? true,
    });
    setImages(getBookImages(book).map((image) => ({ kind: "existing", image })));
    setError("");
    setOpen(true);
  };
  const save = async () => {
    const data = {
      ...form,
      slug: form.slug.trim() || makeSlug(form.title),
      author: "Thooral Publishing",
      publisher: "தூறல் பதிப்பகம்",
      language: "Tamil",
      isDiaryCalendar: true,
      isUpcoming: false,
      pdfPrice: form.bookType === "ebook" ? form.price : form.bookType === "both" ? form.pdfPrice : "",
      pdfSalePrice: form.bookType === "ebook" ? form.salePrice : form.bookType === "both" ? form.pdfSalePrice : "",
    };
    try {
      setSaving(true);
      setError("");
      if (editing) await updateAdminDiaryCalendarProduct(editing._id, data, images);
      else await createAdminDiaryCalendarProduct(data, images);
      await load();
      setOpen(false);
      setImages([]);
    } catch (saveError: unknown) {
      setError(getErrorMessage(saveError, "Unable to save Diary & Calendar product"));
    } finally {
      setSaving(false);
    }
  };
  const remove = async () => {
    if (!deleting) return;
    try {
      setSaving(true);
      setError("");
      await deleteAdminDiaryCalendarProduct(deleting._id);
      await load();
      setDeleting(null);
    } catch (deleteError: unknown) {
      setError(getErrorMessage(deleteError, "Unable to delete Diary & Calendar product"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>{error}</Alert>}
      <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 2, mb: 3 }}>
        <Box><Typography variant="h5" component="h1" sx={{ fontWeight: 850 }}>Diary & Calendar</Typography><Typography color="text.secondary">Manage products separately from Books. Products use the regular cart and checkout.</Typography></Box>
        <Button variant="contained" startIcon={<AddOutlinedIcon />} onClick={startNew}>Add product</Button>
      </Stack>
      {loading ? <Box sx={{ minHeight: 220, display: "grid", placeItems: "center" }}><Typography color="text.secondary">Loading products…</Typography></Box> : products.length === 0 ? (
        <Paper elevation={0} sx={{ p: 4, textAlign: "center", border: `1px solid ${surfaces.border}`, borderRadius: 3 }}><Typography color="text.secondary">No Diary & Calendar products yet.</Typography></Paper>
      ) : (
        <Grid container spacing={2}>
          {products.map((book) => (
            <Grid key={book._id} size={{ xs: 12, sm: 6, xl: 4 }}>
              <Paper elevation={0} sx={{ p: 2.5, height: "100%", border: `1px solid ${surfaces.border}`, borderRadius: 3, opacity: book.isActive === false ? 0.65 : 1 }}>
                {getBookImages(book)[0]?.url && <Box component="img" src={getBookImages(book)[0].url} alt={book.title} loading="lazy" sx={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 2, mb: 2 }} />}
                <Typography variant="h6" sx={{ fontWeight: 800 }}>{book.title}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{book.category?.name || "Uncategorized"} · {book.bookType} · Stock: {book.stock}</Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: "wrap" }}>
                  <Chip size="small" label={`₹${book.salePrice ?? book.price}`} />
                  {book.salePrice !== undefined && book.salePrice < book.price && <Chip size="small" color="success" label="Sale" />}
                  {book.isActive === false && <Chip size="small" label="Hidden" />}
                </Stack>
                <Stack direction="row" sx={{ mt: 1 }}>
                  <Tooltip title="Edit"><IconButton aria-label={`Edit ${book.title}`} onClick={() => startEdit(book)}><EditOutlinedIcon /></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton aria-label={`Delete ${book.title}`} color="error" onClick={() => setDeleting(book)}><DeleteOutlinedIcon /></IconButton></Tooltip>
                </Stack>
              </Paper>
            </Grid>
          ))}
        </Grid>
      )}

      <Dialog open={open} onClose={() => !saving && setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle sx={{ fontWeight: 850 }}>{editing ? "Edit Diary & Calendar product" : "Add Diary & Calendar product"}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth required label="Title" value={form.title} onChange={(event) => { const title = event.target.value; setForm((current) => ({ ...current, title, slug: editing ? current.slug : bookSlug(title) })); }} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth required label="Slug" value={form.slug} onChange={(event) => change("slug", event.target.value.toLowerCase().replace(/\s+/g, "-"))} /></Grid>
            <Grid size={{ xs: 12 }}><TextField fullWidth required multiline minRows={3} label="Description" value={form.description} onChange={(event) => change("description", event.target.value)} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth select required label="Category" value={form.category} onChange={(event) => change("category", event.target.value)}><MenuItem value="">Select category</MenuItem>{categories.filter((category) => category.isActive).map((category) => <MenuItem key={category._id} value={category._id}>{category.name}</MenuItem>)}</TextField></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth select label="Available format" value={form.bookType} onChange={(event) => change("bookType", event.target.value)}><MenuItem value="physical">Physical</MenuItem><MenuItem value="ebook">E-book / PDF</MenuItem><MenuItem value="both">Physical and e-book</MenuItem></TextField></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth required type="number" label={form.bookType === "ebook" ? "Regular price (PDF)" : "Regular price"} value={form.price} slotProps={{ htmlInput: { min: 0, step: "0.01" } }} onChange={(event) => change("price", event.target.value)} /></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth type="number" label={form.bookType === "ebook" ? "Sale price (PDF, optional)" : "Sale price (optional)"} value={form.salePrice} slotProps={{ htmlInput: { min: 0, step: "0.01" } }} helperText="Leave blank when not on sale." onChange={(event) => change("salePrice", event.target.value)} /></Grid>
            {form.bookType === "both" && <><Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth required type="number" label="Regular e-book price" value={form.pdfPrice} slotProps={{ htmlInput: { min: 0, step: "0.01" } }} onChange={(event) => change("pdfPrice", event.target.value)} /></Grid><Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth type="number" label="E-book sale price (optional)" value={form.pdfSalePrice} slotProps={{ htmlInput: { min: 0, step: "0.01" } }} onChange={(event) => change("pdfSalePrice", event.target.value)} /></Grid></>}
            {form.bookType !== "ebook" && <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth required type="number" label="Physical stock" value={form.stock} slotProps={{ htmlInput: { min: 0, step: 1 } }} onChange={(event) => change("stock", event.target.value)} /></Grid>}
            <Grid size={{ xs: 12 }}>
              <BookImageManager images={images} onChange={setImages} />
            </Grid>
            {editing && <Grid size={{ xs: 12 }}><FormControlLabel control={<Checkbox checked={form.isActive} onChange={(event) => change("isActive", event.target.checked)} />} label="Available in store" /></Grid>}
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button disabled={saving} onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={saving || !form.title.trim() || !form.description.trim() || !form.category || !form.price || (form.bookType === "both" && !form.pdfPrice)} onClick={() => void save()}>{saving ? "Saving…" : "Save product"}</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(deleting)} onClose={() => !saving && setDeleting(null)}>
        <DialogTitle sx={{ fontWeight: 850 }}>Delete Diary & Calendar product?</DialogTitle>
        <DialogContent><Alert severity="warning">“{deleting?.title}” and its images will be permanently deleted.</Alert></DialogContent>
        <DialogActions><Button disabled={saving} onClick={() => setDeleting(null)}>Cancel</Button><Button color="error" variant="contained" disabled={saving} onClick={() => void remove()}>Delete permanently</Button></DialogActions>
      </Dialog>
    </Box>
  );
};

export default DiaryCalendar;
