import { surfaces } from "../../design-system/theme/surfaces";
import HeroCarousel from "../../components/HeroCarousel";
import RainEffect from "../../components/RainEffect";
import fallbackHero from "../../assets/hero.png";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import {
  Box,
  Button,
  Container,
  Chip,
  Skeleton,
  Stack,
  Typography,
  Divider,
} from "@mui/material";

import {
  getFeaturedBooks,
  getDiaryCalendarBooks,
  getNewLaunchBooks,
  getUpcomingBooks,
  type Book,
} from "../../services/bookService";

import {
  getCategories,
  type Category,
} from "../../services/categoryService";

import BookCard from "../../components/books/BookCard";
import { getBookImages, cloudinaryImageUrl } from "../../utils/bookImages";
import { getSiteContent, type SiteContent } from "../../services/adminService";

const ContentRow = ({ children, labelledBy, categories = false, loading = false }: {
  children?: ReactNode;
  labelledBy: string;
  categories?: boolean;
  loading?: boolean;
}) => (
  <Box role="region" aria-labelledby={labelledBy} aria-busy={loading} tabIndex={0} sx={{
    display: "grid",
    gridAutoFlow: { xs: "column", md: "row" },
    gridAutoColumns: {
      xs: categories ? "44%" : "72%",
      sm: categories ? "29%" : "42%",
    },
    gridTemplateColumns: {
      md: "repeat(6, minmax(0, 1fr))",
    },
    gap: categories ? 2 : 1.75,
    overflowX: { xs: "auto", md: "visible" },
    overscrollBehaviorX: "contain",
    scrollSnapType: { xs: "x proximity", md: "none" },
    scrollbarWidth: "thin",
    p: 0.5,
    m: -0.5,
    pb: { xs: 1.5, md: 0.5 },
    "& > *": { minWidth: 0, scrollSnapAlign: "start" },
  }}>
    {loading ? Array.from({ length: 6 }, (_, index) => (
      <Box key={index} aria-hidden="true" sx={{ border: "1px solid", borderColor: "divider", borderRadius: 2, overflow: "hidden", bgcolor: "background.paper" }}>
        {categories ? <Skeleton variant="rounded" height={90} /> : <>
          <Skeleton variant="rectangular" sx={{ height: { xs: 180, md: 160, lg: 180 } }} />
          <Box sx={{ p: 1.5 }}><Skeleton width="90%" /><Skeleton width="65%" /><Skeleton width="40%" height={32} /></Box>
        </>}
      </Box>
    )) : children}
  </Box>
);

const SectionHeading = ({ id, title, description, to, linkLabel }: {
  id: string;
  title: string;
  description: string;
  to: string;
  linkLabel: string;
}) => (
  <Stack direction={{ xs: "column", sm: "row" }} useFlexGap spacing={2} sx={{ mb: 2.5, justifyContent: "space-between", alignItems: { xs: "flex-start", sm: "center" }, minHeight: { sm: 56 } }}>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography id={id} component="h2" sx={{ fontSize: { xs: 22, md: 27 }, fontWeight: 800, lineHeight: 1.35, letterSpacing: "-0.02em", color: "primary.dark" }}>{title}</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, fontSize: { xs: 14, md: 15 }, lineHeight: 1.7 }}>{description}</Typography>
    </Box>
    <Button component={RouterLink} to={to} variant="outlined" endIcon={<ArrowForwardRounded />} sx={{
      flexShrink: 0,
      alignSelf: { xs: "flex-start", sm: "center" },
      fontSize: 13,
      fontWeight: 700,
      minHeight: 42,
      px: 2,
      py: 0.875,
      borderRadius: 2,
      borderColor: surfaces.border,
      bgcolor: surfaces.card,
      color: "primary.dark",
      "&:hover": { borderColor: "primary.main", bgcolor: "rgba(30, 58, 138, 0.04)" },
    }}>{linkLabel}</Button>
  </Stack>
);

const EmptySectionNotice = ({ text }: { text: string }) => (
  <Box
    sx={{
      py: 1.5,
      px: 2.5,
      borderRadius: 2,
      bgcolor: surfaces.subtle,
      border: `1px dashed ${surfaces.border}`,
      display: "inline-flex",
      alignItems: "center",
    }}
  >
    <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500 }}>
      {text}
    </Typography>
  </Box>
);

const CategoryTile = ({ category, onClick }: { category: Category; onClick: () => void }) => (
  <Box
    component="button"
    type="button"
    onClick={onClick}
    sx={{
      px: 2,
      py: 1.75,
      height: "100%",
      textAlign: "center",
      bgcolor: surfaces.card,
      border: `1px solid ${surfaces.border}`,
      borderRadius: 2.5,
      cursor: "pointer",
      transition: "transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 0.75,
      minHeight: 74,
      width: "100%",
      color: "text.primary",
      font: "inherit",
      boxShadow: "0 2px 8px rgba(15, 23, 42, 0.03)",
      "&:hover": {
        transform: "translateY(-2px)",
        boxShadow: "0 8px 20px rgba(23, 37, 84, 0.08)",
        borderColor: "#C99935",
      },
      "&:focus-visible": {
        outline: "2px solid",
        outlineColor: "primary.main",
        outlineOffset: 2,
      },
    }}
  >
    <Typography
      sx={{
        fontWeight: 750,
        lineHeight: 1.4,
        wordBreak: "break-word",
        fontSize: { xs: 14, sm: 15 },
        color: "primary.dark",
      }}
    >
      {category.name}
    </Typography>
  </Box>
);

const Home = () => {
  const navigate = useNavigate();

  const [books, setBooks] = useState<Book[]>([]);
  const [diaryCalendarBooks, setDiaryCalendarBooks] = useState<Book[]>([]);
  const [upcomingBooks, setUpcomingBooks] = useState<Book[]>([]);
  const [newLaunchBooks, setNewLaunchBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadHomeData = async () => {
      try {
        const [featuredBooks, newBooks, categoryData, diaryCalendar, upcoming] =
          await Promise.all([
            getFeaturedBooks(),
            getNewLaunchBooks(),
            getCategories(),
            getDiaryCalendarBooks(),
            getUpcomingBooks(),
          ]);

        setBooks(featuredBooks);
        setNewLaunchBooks(newBooks);
        setDiaryCalendarBooks(diaryCalendar);
        setUpcomingBooks(upcoming);
        setCategories(categoryData);
      } catch (error) {
        console.error("Failed to load home data:", error);
      } finally {
        setLoading(false);
      }
    };

    void loadHomeData();
  }, []);

  return (
    <Box>
      {/* Full-page drizzle (தூறல்) across the whole Home page */}
      <RainEffect variant="page" />

      {/* Hero */}
      <DynamicHero navigate={navigate} />

      {/* Categories */}
      <Container component="section" aria-labelledby="categories-heading" maxWidth="xl" sx={{ py: { xs: 3.5, md: 4.5 } }}>
        <SectionHeading id="categories-heading" title="வகை வாரியாகத் தேர்ந்தெடுங்கள்" description="விருப்பமான நூலைக் கண்டறியுங்கள்." to="/categories" linkLabel="அனைத்தையும் காண்க" />

        {loading ? (
          <ContentRow labelledBy="categories-heading" categories loading />
        ) : categories.length === 0 ? (
          <EmptySectionNotice text="நூல் வகைகள் எதுவும் இல்லை." />
        ) : (
          <ContentRow labelledBy="categories-heading" categories>
            {categories.slice(0, 6).map((category) => (
              <CategoryTile key={category._id} category={category} onClick={() => navigate(`/books?category=${category._id}`)} />
            ))}
          </ContentRow>
        )}
      </Container>

      {[
        { id: "new-releases", title: "புதிய வெளியீடுகள்", text: "உங்கள் அடுத்த வாசிப்பிற்கான தொடக்கம்.", items: newLaunchBooks },
        { id: "featured-books", title: "சிறப்பு நூல்கள்", text: "உங்களுக்காகத் தேர்ந்தெடுக்கப்பட்ட சிறந்த நூல்கள்.", items: books },
      ].map(section => <Box component="section" key={section.id} aria-labelledby={`${section.id}-heading`} sx={{ py: { xs: 3.5, md: 4.5 }, borderTop: `1px solid ${surfaces.border}` }}>
        <Container maxWidth="xl">
          <SectionHeading id={`${section.id}-heading`} title={section.title} description={section.text} to="/books" linkLabel="அனைத்து நூல்களையும் காண்க" />
          {loading ? <ContentRow labelledBy={`${section.id}-heading`} loading /> : section.items.length ? <ContentRow labelledBy={`${section.id}-heading`}>{section.items.slice(0, 6).map((book) => <BookCard key={book._id} book={book} compact />)}</ContentRow> : <EmptySectionNotice text="நூல்கள் விரைவில் இங்கே இடம்பெறும்." />}
        </Container>
      </Box>)}
      <Box component="section" aria-labelledby="diary-calendar-heading" sx={{ py: { xs: 3.5, md: 4.5 }, borderTop: `1px solid ${surfaces.border}` }}>
        <Container maxWidth="xl">
          <SectionHeading id="diary-calendar-heading" title="நாட்குறிப்பு & நாட்காட்டி (Diary & Calendar)" description="உங்கள் நாள்களைத் திட்டமிடவும், நினைவுகளைப் பதிவு செய்யவும்." to="/diary-calendar" linkLabel="அனைத்தையும் காண்க" />
          {loading ? <ContentRow labelledBy="diary-calendar-heading" loading /> : diaryCalendarBooks.length ? (
            <ContentRow labelledBy="diary-calendar-heading">
              {diaryCalendarBooks.slice(0, 6).map((book) => (
                <Box key={book._id} component={RouterLink} to={`/diary-calendar/${book.slug}`} sx={{ display: "flex", flexDirection: "column", color: "text.primary", textDecoration: "none", minWidth: 0, borderRadius: 2, overflow: "hidden", "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 }, "&:hover img": { transform: "scale(1.03)" } }}>
                  <Box sx={{ overflow: "hidden", borderRadius: 1.5, bgcolor: surfaces.image }}>
                    <Box component="img" src={getBookImages(book)[0]?.url ? cloudinaryImageUrl(getBookImages(book)[0].url, 480) : undefined} alt={book.title} loading="lazy" decoding="async" sx={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "cover", transition: "transform 250ms ease" }} />
                  </Box>
                  <Typography component="h3" sx={{ mt: 1.25, fontSize: { xs: 14, md: 16 }, lineHeight: 1.5, fontWeight: 750 }}>{book.title}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{book.description}</Typography>
                </Box>
              ))}
            </ContentRow>
          ) : <EmptySectionNotice text="நாட்குறிப்பு & நாட்காட்டி விரைவில் இங்கே இடம்பெறும்." />}
        </Container>
      </Box>
      <Box component="section" aria-labelledby="upcoming-books-heading" sx={{ py: { xs: 3.5, md: 4.5 }, borderTop: `1px solid ${surfaces.border}` }}>
        <Container maxWidth="xl">
          <SectionHeading id="upcoming-books-heading" title="விரைவில் வெளிவரும் நூல்கள்" description="விரைவில் வரும் புதிய படைப்புகள்." to="/books?upcoming=true" linkLabel="அனைத்து நூல்களையும் காண்க" />
          {loading ? <ContentRow labelledBy="upcoming-books-heading" loading /> : upcomingBooks.length ? <ContentRow labelledBy="upcoming-books-heading">{upcomingBooks.slice(0, 6).map((book) => <BookCard key={book._id} book={book} compact />)}</ContentRow> : <EmptySectionNotice text="நூல்கள் விரைவில் இங்கே இடம்பெறும்." />}
        </Container>
      </Box>
      {/* Why Choose Us */}
      <Box
        component="section"
        aria-labelledby="why-choose-us-heading"
        sx={{
          borderTop: `1px solid ${surfaces.border}`,
          py: { xs: 4, md: 5 },
        }}
      >
        <Container maxWidth="xl">
          <Box
            sx={{
              maxWidth: 850,
              mx: "auto",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              textAlign: "center",
              gap: { xs: 2, md: 2.5 },
            }}
          >
            <Typography
              id="why-choose-us-heading"
              component="h2"
              variant="h4"
              sx={{
                fontWeight: 800,
                color: "primary.dark",
                fontSize: { xs: "1.4rem", md: "2rem" },
              }}
            >
              ஏன் தூறல் பதிப்பகம்?
            </Typography>

            <Box
              aria-hidden="true"
              sx={{
                width: 55,
                height: 3,
                bgcolor: "primary.dark",
                borderRadius: 2,
              }}
            />

            <Typography
              variant="body1"
              sx={{
                lineHeight: 2,
                color: "text.secondary",
                fontSize: { xs: "0.9375rem", md: "1rem" },
              }}
            >
              உங்கள் எண்ணங்களுக்கும் எழுத்துகளுக்கும் அழகான நூல் வடிவம்
              கொடுத்து, அவற்றை வாசகர்களிடம் கொண்டு சேர்க்கும் நம்பிக்கையான
              பதிப்பகப் பயணமே தூறல் பதிப்பகம்.
            </Typography>

            <Typography
              variant="h6"
              component="h3"
              sx={{ fontWeight: 700, color: "primary.dark", mt: 1 }}
            >
              எங்கள் பதிப்பகச் சேவைகள்
            </Typography>

            <Box
              component="ul"
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr",
                  sm: "repeat(2, 1fr)",
                },
                gap: { xs: 1.5, md: 2 },
                width: "100%",
                m: 0,
                p: 0,
                textAlign: "left",
                listStyle: "none",
              }}
            >
              {[
                "தரமான அச்சுப் பதிப்பு",
                "தனித்துவமான அட்டைப்பட வடிவமைப்பு",
                "ISBN உள்ளிட்ட பதிப்பக வசதிகள்",
                "பாதுகாப்பான விநியோக சேவை",
                "எளிமையான கட்டண நடைமுறை",
                "எழுத்தாளர்களுக்கு முழுமையான வழிகாட்டுதல்",
              ].map((point) => (
                <Box
                  component="li"
                  key={point}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    px: 2,
                    py: 1.5,
                    borderRadius: 2.5,
                    bgcolor: surfaces.subtle,
                    border: `1px solid ${surfaces.border}`,
                  }}
                >
                  <Box
                    component="span"
                    aria-hidden="true"
                    sx={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      bgcolor: "#172554",
                      color: "#E6A84A",
                      fontSize: 13,
                      fontWeight: 800,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    ✓
                  </Box>
                  <Typography variant="body2" sx={{ lineHeight: 1.6, fontWeight: 600, color: "primary.dark" }}>
                    {point}
                  </Typography>
                </Box>
              ))}
            </Box>

            <Divider sx={{ width: "70%", my: 1 }} />

            <Typography
              variant="subtitle1"
              sx={{ fontWeight: 600, color: "primary.dark" }}
            >
              எழுத்தாளர்களுக்கான முழுமையான வழிகாட்டுதல்
            </Typography>

            <Typography
              variant="h5"
              component="p"
              sx={{
                fontWeight: 800,
                color: "primary.dark",
                lineHeight: 1.7,
                fontSize: { xs: "1.15rem", md: "1.5rem" },
              }}
            >
              எழுத்தை நூலாக்குவோம்…
              <br />
              படைப்பை உலகறியச் செய்வோம்!
            </Typography>

            <Typography variant="body2" color="text.secondary">
              இப்படிக்கு
              <br />
              தூறல் பதிப்பகம்
            </Typography>

            <Typography
              variant="subtitle1"
              sx={{
                fontWeight: 700,
                color: "primary.dark",
                lineHeight: 1.9,
                mt: 1,
              }}
            >
              “சிந்தனை தூறலாய் வீசட்டும்
              <br />
              தமிழ் எங்கும் பரவட்டும்”
            </Typography>
          </Box>
        </Container>
      </Box>
    </Box>
  );
};

const heroDefaults: SiteContent["hero"] = {
  badge: "தூறல் பதிப்பகம்",
  heading: "சிந்தனை தூறலாய் வீசட்டும் தமிழ் எங்கும் பரவட்டும்.",
  description: "கவிதை, சிறுகதை, புதினம் மற்றும் சிறார் படைப்புகள் எனத் தேர்ந்தெடுக்கப்பட்ட தரமான தமிழ் நூல்கள்.",
  primaryButton: "நூல்களை ஆராயுங்கள்",
  secondaryButton: "வகைகளைக் காண்க",
  imageUrl: "",
  imagePublicId: "",
};

const DynamicHero = ({ navigate }: { navigate: (path: string) => void }) => {
  const [hero, setHero] = useState(heroDefaults);
  useEffect(() => {
    void getSiteContent()
      .then((content) => setHero({ ...heroDefaults, ...content.hero }))
      .catch(() => undefined);
  }, []);
  const image = hero.imageUrl || fallbackHero;
  const hasCarouselSlides = (hero.slides || []).some((slide) => slide.enabled && slide.imageUrl);

  return (
    <HeroCarousel hero={hero}>
      <Box
        sx={{
          position: "relative",
          width: "100%",
          minHeight: { xs: 310, sm: 360, md: 420 },
          maxHeight: { xl: 560 },
          overflow: "hidden",
          bgcolor: "#172554",
          display: "grid",
          alignItems: "center",
        }}
      >
        <Box
          component="img"
          src={image}
          alt={hero.heading || "சிறப்பு நூல்கள்"}
          loading="eager"
          fetchPriority="high"
          sx={{
            gridArea: "1 / 1",
            width: "100%",
            height: "100%",
            minHeight: { xs: 310, sm: 360, md: 420 },
            maxHeight: { xl: 560 },
            objectFit: "cover",
            objectPosition: "center",
            display: "block",
          }}
        />
        <Box
          sx={{
            position: "absolute",
            inset: 0,
            background: {
              xs: "linear-gradient(90deg, rgba(9,18,48,.92) 0%, rgba(9,18,48,.78) 68%, rgba(9,18,48,.48) 100%)",
              md: "linear-gradient(90deg, rgba(9,18,48,.86) 0%, rgba(9,18,48,.58) 52%, rgba(9,18,48,.12) 82%)",
            },
          }}
        />
        <RainEffect />
        <Container
          maxWidth="xl"
          sx={{
            position: "relative",
            zIndex: 2,
            gridArea: "1 / 1",
            py: { xs: 3.5, sm: 4.5, md: 6 },
            pb: hasCarouselSlides ? { xs: 6.5, md: 7.5 } : { xs: 3.5, sm: 4.5, md: 6 },
          }}
        >
          <Stack spacing={{ xs: 1.5, sm: 2, md: 2.5 }} sx={{ maxWidth: { xs: "100%", sm: 540, md: 660 }, color: "white" }}>
            {hero.badge && (
              <Chip
                label={hero.badge}
                sx={{
                  alignSelf: "flex-start",
                  maxWidth: "100%",
                  height: "auto",
                  minHeight: 26,
                  fontSize: { xs: 11.5, sm: 12.5 },
                  py: 0.35,
                  fontWeight: 800,
                  color: "#172554",
                  bgcolor: "#DBEAFE",
                  "& .MuiChip-label": { overflow: "hidden", textOverflow: "ellipsis" },
                }}
              />
            )}
            <Typography
              variant="h1"
              sx={{
                color: "white",
                fontWeight: 900,
                fontSize: { xs: "1.45rem", sm: "1.95rem", md: "2.55rem", lg: "3rem" },
                lineHeight: 1.4,
                overflowWrap: "anywhere",
                letterSpacing: 0,
                textWrap: "balance",
                textShadow: "0 2px 18px rgba(0,0,0,.28)",
              }}
            >
              {hero.heading || heroDefaults.heading}
            </Typography>
            <Typography
              sx={{
                color: "rgba(255,255,255,.92)",
                fontSize: { xs: 13.5, sm: 15, md: 16.5 },
                lineHeight: 1.75,
                overflowWrap: "anywhere",
                maxWidth: 600,
              }}
            >
              {hero.description || heroDefaults.description}
            </Typography>
            <Stack direction="row" useFlexGap spacing={1.5} sx={{ pt: 0.5, flexWrap: "wrap", rowGap: 1.25, alignItems: "center" }}>
              <Button
                variant="contained"
                onClick={() => navigate("/books")}
                sx={{
                  minHeight: 44,
                  px: { xs: 2, md: 3 },
                  py: 1,
                  fontSize: { xs: 13, md: 14 },
                  fontWeight: 800,
                  color: "#172554",
                  bgcolor: "white",
                  "&:hover": { bgcolor: "#EFF6FF" },
                }}
              >
                {hero.primaryButton || heroDefaults.primaryButton}
              </Button>
              <Button
                variant="outlined"
                onClick={() => navigate("/categories")}
                sx={{
                  minHeight: 44,
                  px: { xs: 2, md: 3 },
                  py: 1,
                  fontSize: { xs: 13, md: 14 },
                  fontWeight: 700,
                  color: "white",
                  borderColor: "rgba(255,255,255,.78)",
                  bgcolor: "rgba(9,18,48,.28)",
                  "&:hover": { borderColor: "white", bgcolor: "rgba(255,255,255,.15)" },
                }}
              >
                {hero.secondaryButton || heroDefaults.secondaryButton}
              </Button>
            </Stack>
            <Typography
              variant="caption"
              sx={{
                display: { xs: "none", sm: "block" },
                fontSize: 12,
                color: "rgba(255,255,255,.82)",
                letterSpacing: 0,
              }}
            >
              பாதுகாப்பான கட்டணம் · தேர்ந்தெடுக்கப்பட்ட நூல்கள் · நம்பகமான விநியோகம்
            </Typography>
          </Stack>
        </Container>
      </Box>
    </HeroCarousel>
  );
};

export default Home;
