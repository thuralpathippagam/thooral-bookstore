import PageTitle from "../../components/PageTitle";
import BookGridSkeleton from "../../components/books/BookGridSkeleton";
import { surfaces } from "../../design-system/theme/surfaces";
import { useEffect, useState } from "react";
import { Alert, Box, Button, Container, FormControl, InputLabel, MenuItem, Pagination, Paper, Select, Stack, Typography } from "@mui/material";
import { useSearchParams } from "react-router-dom";
import { getCategories, type Category } from "../../services/categoryService";
import { getBooks } from "../../services/bookService";
import BookGrid from "../../components/books/BookGrid";

type Results = Awaited<ReturnType<typeof getBooks>>;
type SortOption = "" | "price_asc" | "price_desc" | "title_asc";

const pageNumber = (value: string | null) => {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
};

const BooksContent = ({
  search,
  category,
  upcoming,
  bookType,
  sort,
}: {
  search: string;
  category: string;
  upcoming: boolean;
  bookType: "" | "physical" | "ebook";
  sort: SortOption;
}) => {
  const [params, setParams] = useSearchParams();
  const singlePage = pageNumber(params.get("singlePage"));
  const collectionPage = pageNumber(params.get("collectionPage"));
  const [results, setResults] = useState<{ single: Results; collection: Results } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    let active = true;
    void getCategories()
      .then((items) => {
        if (active) setCategories(items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const categoryName = categories.find((item) => item._id === category)?.name || "";

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError("");
      const filters = {
        search: search || undefined,
        category: category || undefined,
        upcoming: upcoming ? true : undefined,
        bookType: bookType || undefined,
        sort: sort || undefined,
        limit: 12,
      };
      try {
        const [single, collection] = await Promise.all([
          getBooks({ ...filters, bookKind: "single", page: singlePage }, controller.signal),
          getBooks({ ...filters, bookKind: "collection", page: collectionPage }, controller.signal),
        ]);
        if (!controller.signal.aborted) setResults({ single, collection });
      } catch {
        if (!controller.signal.aborted) setError("நூல்களை ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => controller.abort();
  }, [search, category, upcoming, bookType, sort, singlePage, collectionPage, retry]);

  const changePage = (kind: "single" | "collection", page: number) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (page === 1) next.delete(`${kind}Page`);
      else next.set(`${kind}Page`, String(page));
      return next;
    });
  };

  const updateFilter = (key: string, value: string | null) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (!value) next.delete(key);
      else next.set(key, value);
      next.delete("singlePage");
      next.delete("collectionPage");
      return next;
    });
  };

  const resetAllFilters = () => {
    setParams((current) => {
      const next = new URLSearchParams();
      const currentSearch = current.get("search");
      if (currentSearch) next.set("search", currentSearch);
      return next;
    });
  };

  const hasActiveFilters = Boolean(category || upcoming || bookType || sort);

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2, md: 2.5 } }}>
      <PageTitle>{upcoming ? "விரைவில் வெளிவரும் நூல்கள்" : categoryName ? `${categoryName} — நூல்கள்` : "நூல்கள்"}</PageTitle>

      <Paper
        elevation={0}
        sx={{
          p: { xs: 1.5, sm: 2 },
          mb: 2.5,
          borderRadius: 3,
          border: `1px solid ${surfaces.border}`,
          bgcolor: surfaces.card,
          boxShadow: "0 2px 12px rgba(23,37,84,0.03)",
        }}
      >
        <Stack spacing={1.5}>
          <Stack
            direction={{ xs: "column", lg: "row" }}
            spacing={1.5}
            sx={{ justifyContent: "space-between", alignItems: { lg: "center" } }}
          >
            {/* Segmented Status Toggle */}
            <Box
              role="group"
              aria-label="நூல் நிலை"
              sx={{
                display: "inline-flex",
                p: 0.5,
                borderRadius: 2.5,
                bgcolor: surfaces.subtle,
                border: `1px solid ${surfaces.border}`,
                alignSelf: { xs: "stretch", sm: "flex-start" },
              }}
            >
              {[
                { label: "வெளியான நூல்கள்", value: null, active: !upcoming },
                { label: "விரைவில் வெளிவரும் நூல்கள்", value: "true", active: upcoming },
              ].map((item) => (
                <Button
                  key={item.label}
                  size="small"
                  disableElevation
                  variant={item.active ? "contained" : "text"}
                  onClick={() => updateFilter("upcoming", item.value)}
                  sx={{
                    flex: { xs: 1, sm: "none" },
                    minHeight: 36,
                    px: 2,
                    borderRadius: 2,
                    fontSize: 13,
                    fontWeight: item.active ? 750 : 600,
                    color: item.active ? "white" : "text.secondary",
                    bgcolor: item.active ? "primary.dark" : "transparent",
                    "&:hover": {
                      bgcolor: item.active ? "primary.dark" : "rgba(23,37,84,0.06)",
                    },
                  }}
                >
                  {item.label}
                </Button>
              ))}
            </Box>

            {/* Aligned Dropdown Controls */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(160px, 1fr))" },
                gap: 1.5,
                flex: { lg: "0 1 620px" },
              }}
            >
              <FormControl size="small" fullWidth>
                <InputLabel id="books-format-filter-label">வடிவம்</InputLabel>
                <Select
                  labelId="books-format-filter-label"
                  label="வடிவம்"
                  value={bookType}
                  onChange={(event) => updateFilter("bookType", event.target.value || null)}
                >
                  <MenuItem value="">அனைத்து வடிவங்களும்</MenuItem>
                  <MenuItem value="physical">அச்சு நூல்</MenuItem>
                  <MenuItem value="ebook">மின்னூல் (PDF)</MenuItem>
                </Select>
              </FormControl>

              <FormControl size="small" fullWidth>
                <InputLabel id="books-category-filter-label">நூல் வகை</InputLabel>
                <Select
                  labelId="books-category-filter-label"
                  label="நூல் வகை"
                  value={category}
                  onChange={(event) => updateFilter("category", event.target.value || null)}
                >
                  <MenuItem value="">அனைத்து வகைகளும்</MenuItem>
                  {categories.map((item) => (
                    <MenuItem key={item._id} value={item._id}>
                      {item.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl size="small" fullWidth>
                <InputLabel id="books-sort-filter-label">வரிசைப்படுத்துக</InputLabel>
                <Select
                  labelId="books-sort-filter-label"
                  label="வரிசைப்படுத்துக"
                  value={sort}
                  onChange={(event) => updateFilter("sort", event.target.value || null)}
                >
                  <MenuItem value="">புதிய வெளியீடுகள்</MenuItem>
                  <MenuItem value="price_asc">விலை: குறைவு → அதிகம்</MenuItem>
                  <MenuItem value="price_desc">விலை: அதிகம் → குறைவு</MenuItem>
                  <MenuItem value="title_asc">நூல் பெயர் (அ–ஔ)</MenuItem>
                </Select>
              </FormControl>
            </Box>
          </Stack>

          {hasActiveFilters && (
            <Stack
              direction="row"
              spacing={1.5}
              sx={{
                pt: 1,
                borderTop: `1px solid ${surfaces.border}`,
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                {categoryName ? `தேர்ந்தெடுத்த வகை: ${categoryName}` : "வடிகட்டிகள் செயலில் உள்ளன"}
              </Typography>
              <Button size="small" onClick={resetAllFilters} sx={{ minHeight: 32, px: 1.5, py: 0.25, fontSize: 12.5, fontWeight: 700 }}>
                வடிகட்டிகளை மீட்டமை
              </Button>
            </Stack>
          )}
        </Stack>
      </Paper>

      {search && (
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          “{search}” என்பதற்கான தேடல் முடிவுகள்
        </Typography>
      )}
      {loading ? (
        <BookGridSkeleton />
      ) : error ? (
        <Alert severity="error" action={<Button color="inherit" onClick={() => setRetry((value) => value + 1)}>மீண்டும்</Button>}>
          {error}
        </Alert>
      ) : (
        results && (
          <Stack spacing={{ xs: 5, md: 7 }}>
            {results.single.total === 0 && results.collection.total === 0 && (
              <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 3, borderColor: surfaces.border, bgcolor: surfaces.subtle }}>
                <Typography sx={{ fontWeight: 700, mb: 1 }}>தேர்ந்தெடுத்த வடிகட்டிகளுக்குப் பொருந்தும் நூல்கள் கிடைக்கவில்லை.</Typography>
                {hasActiveFilters && (
                  <Button variant="outlined" onClick={resetAllFilters} sx={{ mt: 1 }}>
                    அனைத்து நூல்களையும் காண்க
                  </Button>
                )}
              </Paper>
            )}
            {(["single", "collection"] as const).map((kind) => {
              const result = results[kind];
              if (result.total === 0) return null;
              const title = kind === "single" ? "தனி நூல்கள்" : "தொகுப்பு நூல்கள்";
              const page = kind === "single" ? singlePage : collectionPage;
              return (
                <Box component="section" key={kind} aria-labelledby={`${kind}-heading`}>
                  <Stack direction="row" spacing={2} sx={{ alignItems: "baseline", mb: 3, flexWrap: "wrap" }}>
                    <Typography component="h2" id={`${kind}-heading`} sx={{ fontSize: { xs: 21, md: 26 }, fontWeight: 700, color: "primary.dark" }}>
                      {title}
                    </Typography>
                    <Typography sx={{ fontSize: 14, color: "text.secondary" }}>{result.total} நூல்கள்</Typography>
                  </Stack>
                  {result.books.length ? (
                    <BookGrid books={result.books} />
                  ) : (
                    <Alert severity="info" action={<Button onClick={() => changePage(kind, 1)}>முதல் பக்கம்</Button>}>
                      இந்தப் பக்கத்தில் நூல்கள் இல்லை.
                    </Alert>
                  )}
                  {result.pages > 1 && (
                    <Pagination
                      aria-label={`${title} பக்கங்கள்`}
                      count={result.pages}
                      page={Math.min(page, result.pages)}
                      onChange={(_, value) => changePage(kind, value)}
                      color="primary"
                      sx={{ mt: 3, "& .MuiPagination-ul": { justifyContent: "center" } }}
                    />
                  )}
                </Box>
              );
            })}
          </Stack>
        )
      )}
    </Container>
  );
};

const Books = () => {
  const [params] = useSearchParams();
  const search = params.get("search") || "";
  const category = params.get("category") || "";
  const upcoming = params.get("upcoming") === "true";
  const rawType = params.get("bookType");
  const bookType: "" | "physical" | "ebook" = rawType === "physical" || rawType === "ebook" ? rawType : "";
  const rawSort = params.get("sort");
  const sort: SortOption = rawSort === "price_asc" || rawSort === "price_desc" || rawSort === "title_asc" ? rawSort : "";
  return <BooksContent key={JSON.stringify([search, category, upcoming, bookType, sort])} search={search} category={category} upcoming={upcoming} bookType={bookType} sort={sort} />;
};
export default Books;
