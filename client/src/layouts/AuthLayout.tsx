import { ArrowBackRounded, AutoStoriesRounded, BookmarkBorderRounded } from "@mui/icons-material";
import { Box, Button, Stack, Typography } from "@mui/material";
import DefaultPropsProvider from "@mui/material/DefaultPropsProvider";
import { Link, Outlet, useMatch } from "react-router-dom";

const BRAND = "#172554";
const ACCENT = "#E4B461";


const Logo = () => (
  <Box component={Link} to="/" aria-label="தூறல் பதிப்பகம் — முகப்பு" sx={{ display: "inline-flex", flexShrink: 0 }}>
    <Box component="img" src="/thooral-logo.jpeg" alt="தூறல் பதிப்பகம்" sx={{ height: 48, width: "auto", borderRadius: 1.5, bgcolor: "#fff", p: 0.5, display: "block" }} />
  </Box>
);


const AuthLayout = () => {
  const isLogin = Boolean(useMatch("/login"));
  return (
  <DefaultPropsProvider value={{ MuiStack: { useFlexGap: true } }}>
  <Box sx={{ minHeight: "100dvh", height: { md: "100dvh" }, overflow: { md: "hidden" }, gridTemplateRows: { md: "minmax(0, 1fr)" }, display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 0.9fr) minmax(0, 1.1fr)" }, bgcolor: "#F7F5F0" }}>
    <Box component="aside" sx={{ display: { xs: "none", md: "flex" }, position: "relative", overflow: "hidden", flexDirection: "column", px: { md: 5, lg: 7 }, py: { md: 3, lg: 4 }, color: "#fff", bgcolor: BRAND, backgroundImage: "radial-gradient(ellipse at 0% 100%, #304671 0%, transparent 65%)" }}>
      <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
        <Logo />
        <Typography sx={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.18em", color: "#DDDFF0" }}>THOORAL<br />PUBLICATIONS</Typography>
      </Stack>
      <Stack spacing={2} sx={{ my: "auto", py: "clamp(16px, 3vh, 40px)", maxWidth: 460, position: "relative", zIndex: 1 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", color: ACCENT }}>
          <AutoStoriesRounded sx={{ fontSize: 20 }} />
          <Typography sx={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.12em" }}>FOR THE LOVE OF READING</Typography>
        </Stack>
        <Typography component="p" lang="ta" sx={{ fontSize: { md: 30, lg: 36 }, lineHeight: 1.65, fontWeight: 700, letterSpacing: "-0.035em" }}>
          ஒரு நல்ல நூல்.<br /><Box component="span" sx={{ color: ACCENT }}>ஒரு புதிய உலகம்.</Box>
        </Typography>
        <Typography lang="ta" sx={{ maxWidth: 360, fontSize: 15, lineHeight: 2, color: "#CDD5E6" }}>
          உங்களுக்குப் பிடித்த தமிழ் நூல்களுடன், அடுத்த வாசிப்புப் பயணத்தைத் தொடங்குங்கள்.
        </Typography>
        <Box aria-hidden="true" sx={{ pt: 1, pb: 1, "@media (max-height: 740px)": { display: "none" } }}>
          <Box sx={{ display: "flex", alignItems: "flex-end", gap: 1.5, height: 180, borderBottom: "2px solid #72809B", px: 2 }}>
            {[
              { title: "இலக்கியம்", color: "#E4B461", height: 160, rotate: "-8deg" },
              { title: "கவிதை", color: "#EBE5D9", height: 140, rotate: "0deg" },
              { title: "கதைகள்", color: "#91B3AD", height: 175, rotate: "0deg" },
            ].map((book) => (
              <Box key={book.title} sx={{ height: book.height, width: 68, bgcolor: book.color, color: BRAND, borderRadius: "4px 7px 0 0", transform: `rotate(${book.rotate})`, transformOrigin: "bottom center", boxShadow: "inset 6px 0 rgba(0,0,0,.1), 8px 0 16px rgba(0,0,0,.12)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", py: 2 }}>
                <Box sx={{ width: 38, borderTop: "2px solid currentColor", opacity: 0.5 }} />
                <Typography sx={{ writingMode: "vertical-rl", fontSize: 12, fontWeight: 700 }}>{book.title}</Typography>
                <BookmarkBorderRounded sx={{ fontSize: 18 }} />
              </Box>
            ))}
          </Box>
        </Box>
        <Typography sx={{ color: "#CDD5E6", fontSize: 13, lineHeight: 1.8 }}>தமிழ் நூல்கள். மனம் நிறைந்த வாசிப்பு.</Typography>
      </Stack>
      <Typography sx={{ fontSize: 12, color: "#BDC7DC" }}>© {new Date().getFullYear()} தூறல் பதிப்பகம்</Typography>
    </Box>

    <Box component="main" sx={{ minWidth: 0, minHeight: 0, overflowY: { md: "auto" }, display: "flex", flexDirection: "column", px: { xs: 2, sm: 4, lg: 7 }, py: { xs: 2, md: 1.5 } }}>
      <Stack component="header" direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 2, mb: { xs: 3, md: 0.5 } }}>
        <Box sx={{ display: { xs: "block", md: "none" } }}><Logo /></Box>
        <Button component={Link} to="/" startIcon={<ArrowBackRounded sx={{ fontSize: 17 }} />} sx={{ color: "text.secondary", fontSize: 12, px: 1, ml: { md: "auto" } }}>முகப்புக்குத் திரும்புக</Button>
      </Stack>
      <Box sx={{ flex: "1 0 auto", display: "flex", alignItems: "center", justifyContent: "center", py: { xs: 1, md: 0.5 } }}>
        <Box sx={{ width: "100%", maxWidth: isLogin ? 420 : 520, bgcolor: "#fff", border: "1px solid #E8E5DF", borderRadius: 3, p: isLogin ? { xs: 2, sm: 2.5 } : { xs: 2.5, sm: 4, md: 3 }, boxShadow: "0 12px 48px rgba(23,37,84,0.045)", "& .MuiTypography-h5": { fontSize: { xs: "1.4rem", sm: "1.65rem" }, lineHeight: 1.6, color: BRAND, letterSpacing: "-0.025em" }, "& .MuiOutlinedInput-root": { minHeight: 54, bgcolor: "#fff" }, "& .MuiButton-contained": { minHeight: 50 }, "& .MuiFormHelperText-root": { mx: 0, fontSize: 12 }, "& a:focus-visible, & button:focus-visible": { outline: "3px solid #5276CC", outlineOffset: 3 } }}>
          <Box sx={{
            // Use gap-based Stack spacing throughout auth to avoid adding margins and gaps together.
            // The form panel can still scroll for zoom, validation messages, or unusually short screens.
            "@media (min-width: 900px)": {
              "& > .MuiStack-root": { gap: isLogin ? 1 : 1.5 },
              "& > form": { gap: 1.5 },
              "& > form > .MuiStack-root": { gap: 1.5 },
              "& form.MuiStack-root": { gap: isLogin ? 1.25 : 1.5 },
              "& .MuiOutlinedInput-root": { minHeight: isLogin ? 44 : 50 },
              "& .MuiOutlinedInput-input": { py: isLogin ? 1 : 1.5 },
              "& .MuiTypography-h5": { fontSize: isLogin ? "1.2rem" : "1.5rem", lineHeight: 1.5 },
              "& .MuiButton-contained": { minHeight: isLogin ? 44 : 46 },
              "& .MuiBox-root > .MuiStack-root": { my: 0.5 },
            },
          }}>
            <Outlet />
          </Box>
        </Box>
      </Box>
      <Typography sx={{ textAlign: "center", color: "text.secondary", fontSize: 11, pt: { xs: 3, md: 1 }, pb: 0.5 }}>THOORAL PUBLICATIONS · தமிழ் நூல்களின் இல்லம்</Typography>
    </Box>
  </Box>
  </DefaultPropsProvider>
  );
};


export default AuthLayout;

