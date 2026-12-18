import { useEffect, useState } from "react";
import { Box, Button, Container, Paper, Stack, Typography } from "@mui/material";
import AutoStoriesOutlinedIcon from "@mui/icons-material/AutoStoriesOutlined";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import CreateOutlinedIcon from "@mui/icons-material/CreateOutlined";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import { Link } from "react-router-dom";
import { getSiteContent, type SiteContent } from "../../services/adminService";
import { surfaces } from "../../design-system/theme/surfaces";

const NAVY = "#172554";
const GOLD_ACCENT = "#B99754";
const GOLD_TEXT = "#82520C";

const defaults: SiteContent["about"] = {
  eyebrow: "எங்களைப் பற்றி",
  heading: "தமிழ் வாசிப்பின் மகிழ்ச்சியை ஒவ்வொரு இல்லத்திற்கும் கொண்டு செல்கிறோம்.",
  title: "தூறல் பதிப்பகம்",
  description: "தூறல் பதிப்பகம் என்பது தமிழ் எழுத்தாளர்கள், கவிஞர்கள் மற்றும் புதிய படைப்பாளர்களின் சிந்தனைகளுக்கும் படைப்புகளுக்கும் ஒரு சிறந்த வெளியீட்டுத் தளமாக செயல்படும் பதிப்பகம்.ஒரு சிறிய சிந்தனை, ஒரு கவிதை, ஒரு கதை அல்லது ஒரு கட்டுரை என ஒவ்வொரு படைப்பிற்குப் பின்னாலும் ஒரு படைப்பாளியின் கனவும் உழைப்பும் இருக்கிறது. அந்தப் படைப்புகளைத் தரமான முறையில் தொகுத்து, அழகிய வடிவமைப்புடன் புத்தகங்களாக உலகின் முன் கொண்டு வருவதே எங்கள் நோக்கம்.புதிய படைப்பாளர்களுக்கு வாய்ப்பளிப்பதோடு மட்டுமல்லாமல், தமிழ் இலக்கியத்தின் பல்வேறு வடிவங்களையும் வாசகர்களிடம் கொண்டு சேர்ப்பதில் தூறல் பதிப்பகம் தொடர்ந்து பயணிக்கிறது.படைப்பாளரின் முதல் படைப்பிலிருந்து, அவர்களின் இலக்கியப் பயணத்தின் அடுத்தடுத்த படிகள் வரை துணை நிற்கும் ஒரு நம்பிக்கையான பதிப்பகமாக உருவாகுவதே எங்கள் பயணம்.ஒரு சிந்தனை பிறக்கட்டும்…ஒரு படைப்பு மலரட்டும்…அது தூறலாய் தமிழெங்கும் பரவட்டும்!",
  mission: "தரமான தமிழ் நூல்களை வாசகர்களிடம் கொண்டு சேர்ப்பதும், எழுத்தாளர்களின் படைப்புகளுக்கு ஓர் இடம் அளிப்பதும் எங்கள் நோக்கம். ஒவ்வொரு நூலும் புதிய சிந்தனைகளுக்கும் மகிழ்ச்சியான வாசிப்புக்கும் வழிவகுக்க வேண்டும் என விரும்புகிறோம்.",
  vision: "ஒவ்வொரு படைப்பாளியின் சிந்தனையும் ஒரு தூறலாய் தொடங்கி, காலத்தைக் கடந்து நிற்கும் தமிழ் இலக்கியப் பதிவாக மலரச் செய்வது.",
};

const values = [
  { title: "தேர்ந்தெடுத்த நூல்கள்", text: "தமிழ் இலக்கியம் முதல் புதிய சிந்தனைகள் வரை, உங்கள் அடுத்த வாசிப்பைக் கண்டறிய ஒரு இடம்.", icon: <AutoStoriesOutlinedIcon /> },
  { title: "தமிழின் மீது அன்பு", text: "தமிழ் மொழியின் செழுமையையும் எழுத்தாளர்களின் தனித்துவமான குரல்களையும் கொண்டாடுகிறோம்.", icon: <CreateOutlinedIcon /> },
  { title: "வாசகர்களுடன் இணைந்து", text: "உங்கள் கேள்விகளையும் கருத்துகளையும் வரவேற்கிறோம். உங்கள் வாசிப்புப் பயணத்தில் உடனிருக்க விரும்புகிறோம்.", icon: <FavoriteBorderRoundedIcon /> },
];

const storyParagraphs = (description: string) => description
  .replace(/தமிழ் Languageயின்/g, "தமிழ் மொழியின்")
  .split(/\n+/u)
  .flatMap((paragraph) => paragraph.replace(/([.!?])(?=\S)/gu, "$1 ").split(/(?<=[.!?])\s+/u))
  .map((paragraph) => paragraph.trim())
  .filter(Boolean);

const About = () => {
  const [about, setAbout] = useState(defaults);
  const [failedImage, setFailedImage] = useState("");
  const [failedSignature, setFailedSignature] = useState("");

  useEffect(() => {
    let active = true;
    const prevTitle = document.title;
    document.title = "எங்களைப் பற்றி | தூறல் பதிப்பகம்";
    void getSiteContent()
      .then((content) => { if (active) setAbout({ ...defaults, ...content.about }); })
      .catch(() => undefined);
    return () => {
      active = false;
      document.title = prevTitle;
    };
  }, []);

  const ownerImage = about.ownerImageUrl?.trim() || "";
  const signatureImage = about.signatureImageUrl?.trim() || "";
  const showSignature = /^https?:\/\//i.test(signatureImage) && failedSignature !== signatureImage;
  const showOwnerImage = /^https?:\/\//i.test(ownerImage) && failedImage !== ownerImage;
  const paragraphs = storyParagraphs(about.description);
  const taglineIndex = paragraphs.findIndex((paragraph) => paragraph.startsWith("ஒரு சிந்தனை பிறக்கட்டும்"));
  const tagline = taglineIndex >= 0 ? paragraphs[taglineIndex] : "";
  const story = paragraphs.filter((_, index) => index !== taglineIndex);

  return (
    <Box sx={{ bgcolor: surfaces.canvas, minHeight: "100%", overflowX: "clip" }}>
      <Container maxWidth="lg" sx={{ py: { xs: 2.5, sm: 3, md: 3.5 } }}>
        <Box component="header" sx={{ textAlign: "center", mb: { xs: 2.5, sm: 3, md: 3.5 } }}>
          <Typography component="p" sx={{ color: GOLD_TEXT, fontSize: { xs: 11, sm: 12 }, fontWeight: 700, letterSpacing: "0.18em", mb: 0.5 }}>
            THOORAL PATHIPPAGAM
          </Typography>
          <Typography component="h1" sx={{ color: NAVY, fontSize: { xs: 27, sm: 32, md: 38 }, fontWeight: 750, lineHeight: 1.55 }}>
            எங்களைப் பற்றி
          </Typography>
          <Box aria-hidden="true" sx={{ width: 52, height: 2, mx: "auto", mt: 1, bgcolor: GOLD_ACCENT, borderRadius: 2 }} />
        </Box>

        <Box
          component="section"
          aria-label="தூறல் பதிப்பகத்தின் அறிமுகம்"
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(210px, 0.82fr) minmax(0, 1.5fr)", md: "minmax(260px, 0.85fr) minmax(0, 1.55fr)" },
            gap: { xs: 2.5, sm: 3, md: 5 },
            alignItems: "start",
          }}
        >
          <Paper
            component="aside"
            elevation={0}
            sx={{
              width: "100%",
              maxWidth: { xs: 330, sm: "none" },
              mx: "auto",
              overflow: "hidden",
              bgcolor: "#FFFFFF",
              border: "1px solid rgba(23,43,85,0.10)",
              borderRadius: { xs: 3, md: 4 },
              boxShadow: "0 16px 42px rgba(23,43,85,0.08)",
            }}
          >
            <Box sx={{ p: { xs: 1.5, sm: 1.75 }, pb: 0 }}>
              <Box sx={{ width: "100%", aspectRatio: "4 / 4.6", maxHeight: 430, display: "grid", placeItems: "center", overflow: "hidden", bgcolor: surfaces.subtle, borderRadius: 2.5 }}>
                {showOwnerImage ? (
                  <Box
                    component="img"
                    src={ownerImage}
                    alt={about.ownerName ? `${about.ownerName} — ${about.title}` : "தூறல் பதிப்பக நிறுவனர்"}
                    loading="lazy"
                    decoding="async"
                    onError={() => setFailedImage(ownerImage)}
                    sx={{ display: "block", width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top" }}
                  />
                ) : (
                  <PersonOutlineRoundedIcon aria-label="நிறுவனர் புகைப்படம்" sx={{ color: "rgba(23,43,85,0.25)", fontSize: 88 }} />
                )}
              </Box>
            </Box>
            <Box sx={{ p: { xs: 2, sm: 2.25, md: 2.75 }, textAlign: "center" }}>
              <Box aria-hidden="true" sx={{ width: 30, height: 1, bgcolor: GOLD_ACCENT, mx: "auto", mb: 1.5 }} />
              <Typography sx={{ color: NAVY, fontSize: { xs: 17, sm: 18 }, fontWeight: 700, lineHeight: 1.65, overflowWrap: "anywhere" }}>
                {about.ownerName || about.title}
              </Typography>
              <Typography sx={{ mt: 0.5, color: GOLD_TEXT, fontSize: 12, fontWeight: 700, letterSpacing: "0.02em" }}>
                நிறுவனர் &amp; பதிப்பாளர்
              </Typography>
              {about.ownerMessage && (
                <Typography component="blockquote" sx={{ m: 0, mt: 2, color: "text.secondary", fontSize: 13, lineHeight: 1.95, fontStyle: "italic", overflowWrap: "anywhere" }}>
                  “{about.ownerMessage}”
                </Typography>
              )}
            </Box>
          </Paper>

          <Box sx={{ minWidth: 0, pt: { sm: 0.5, md: 1 } }}>
            <Typography sx={{ color: GOLD_TEXT, fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", mb: 1 }}>
              {about.title}
            </Typography>
            <Typography component="h2" sx={{ color: NAVY, fontSize: { xs: 22, sm: 24, md: 29 }, lineHeight: { xs: 1.65, md: 1.7 }, fontWeight: 700, mb: 2 }}>
              {about.heading}
            </Typography>
            <Typography component="h3" sx={{ color: NAVY, fontSize: 17, fontWeight: 700, mb: 1.25 }}>
              எங்கள் கதை
            </Typography>
            <Stack spacing={1.5} sx={{ maxWidth: 720 }}>
              {story.map((paragraph, index) => (
                <Typography key={`${index}-${paragraph.slice(0, 24)}`} component="p" sx={{ m: 0, color: "#46536B", fontSize: { xs: 14, sm: 14.5, md: 15 }, lineHeight: { xs: 2, md: 2.05 }, overflowWrap: "anywhere", textAlign: "left" }}>
                  {paragraph}
                </Typography>
              ))}
            </Stack>

            {tagline && (
              <Paper elevation={0} sx={{ mt: { xs: 2.5, md: 3 }, p: { xs: 2, sm: 2.5 }, borderRadius: 2.5, bgcolor: "#FFFFFF", border: "1px solid rgba(185,151,84,0.38)", borderLeft: `3px solid ${GOLD_ACCENT}` }}>
                <Typography sx={{ color: GOLD_TEXT, fontSize: 11.5, fontWeight: 700, letterSpacing: "0.12em", mb: 0.75 }}>
                  எங்கள் அடையாளம்
                </Typography>
                <Typography sx={{ color: NAVY, fontSize: { xs: 16, sm: 18 }, fontWeight: 650, lineHeight: 1.9, overflowWrap: "anywhere" }}>
                  {tagline}
                </Typography>
              </Paper>
            )}

            <Box component="footer" sx={{ mt: { xs: 3, md: 4 }, pt: 2.5, borderTop: "1px solid rgba(23,43,85,0.14)" }}>
              <Typography sx={{ color: "text.secondary", fontSize: 13, mb: 1 }}>
                அன்புடன்,
              </Typography>
              {showSignature && (
                <Box component="img" src={signatureImage} alt={about.ownerName ? `${about.ownerName} — கையொப்பம்` : "நிறுவனரின் கையொப்பம்"} loading="lazy" decoding="async" onError={() => setFailedSignature(signatureImage)} sx={{ display: "block", width: { xs: 150, sm: 175 }, height: 64, objectFit: "contain", objectPosition: "left center", mb: 0.5 }} />
              )}
              <Typography sx={{ color: NAVY, fontSize: 16, fontWeight: 700, lineHeight: 1.7, overflowWrap: "anywhere" }}>
                {about.ownerName || about.title}
              </Typography>
              <Typography sx={{ color: GOLD_TEXT, fontSize: 12, fontWeight: 700, mt: 0.25 }}>
                நிறுவனர் &amp; பதிப்பாளர், {about.title}
              </Typography>
            </Box>
          </Box>
        </Box>

        <Box component="section" aria-label="எங்கள் நோக்கமும் தொலைநோக்கும்" sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: { xs: 1.5, md: 2.5 }, mt: { xs: 4, sm: 5, md: 7 } }}>
          {[
            { id: "publisher-mission", title: "எங்கள் நோக்கம்", text: about.mission || defaults.mission, icon: <FlagOutlinedIcon /> },
            { id: "publisher-vision", title: "எங்கள் தொலைநோக்கு", text: about.vision || defaults.vision, icon: <VisibilityOutlinedIcon /> },
          ].map((item) => (
            <Paper key={item.id} component="section" aria-labelledby={item.id} elevation={0} sx={{ p: { xs: 2.25, sm: 2.75, md: 3.25 }, border: "1px solid rgba(23,43,85,0.10)", borderRadius: 3, bgcolor: "#FFFFFF" }}>
              <Box sx={{ display: "inline-flex", p: 1.1, mb: 1.5, borderRadius: 2, bgcolor: "rgba(185,151,84,0.16)", color: GOLD_TEXT }}>{item.icon}</Box>
              <Typography id={item.id} component="h2" sx={{ color: NAVY, fontSize: 18, fontWeight: 700, mb: 1 }}>
                {item.title}
              </Typography>
              <Typography sx={{ color: "#536078", fontSize: 14, lineHeight: 2, overflowWrap: "anywhere" }}>
                {item.text}
              </Typography>
            </Paper>
          ))}
        </Box>

        <Box component="section" aria-labelledby="publisher-values" sx={{ mt: { xs: 4, md: 6 } }}>
          <Typography id="publisher-values" component="h2" sx={{ color: NAVY, textAlign: "center", fontSize: { xs: 20, md: 24 }, fontWeight: 700, lineHeight: 1.7, mb: { xs: 2, md: 3 } }}>
            ஏன் எங்களைத் தேர்ந்தெடுக்க வேண்டும்?
          </Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" }, gap: { xs: 1.5, md: 2 } }}>
            {values.map(({ title, text, icon }) => (
              <Paper key={title} elevation={0} sx={{ p: { xs: 2.25, md: 2.75 }, border: "1px solid rgba(23,43,85,0.10)", borderRadius: 3, bgcolor: "#FFFFFF" }}>
                <Box sx={{ display: "inline-flex", p: 1.1, bgcolor: "rgba(185,151,84,0.16)", color: GOLD_TEXT, borderRadius: 2, mb: 1.5 }}>{icon}</Box>
                <Typography component="h3" sx={{ color: NAVY, fontSize: 16, fontWeight: 700, lineHeight: 1.8 }}>{title}</Typography>
                <Typography sx={{ mt: 0.75, color: "#536078", fontSize: 13, lineHeight: 1.95 }}>{text}</Typography>
              </Paper>
            ))}
          </Box>
        </Box>

        <Paper component="section" aria-labelledby="browse-heading" elevation={0} sx={{ mt: { xs: 4, md: 6 }, px: { xs: 2, sm: 3, md: 5 }, py: { xs: 3, md: 4 }, bgcolor: NAVY, textAlign: "center", borderRadius: { xs: 3, md: 4 }, color: "#FFFFFF" }}>
          <AutoStoriesOutlinedIcon sx={{ color: "#F4C878", fontSize: 30, mb: 1.25 }} />
          <Typography id="browse-heading" component="h2" sx={{ color: "#FFFFFF", fontSize: { xs: 19, md: 23 }, fontWeight: 700, lineHeight: 1.8, mb: 1 }}>
            உங்கள் அடுத்த வாசிப்பைக் கண்டறியுங்கள்
          </Typography>
          <Typography sx={{ color: "rgba(255,255,255,0.82)", fontSize: 14, lineHeight: 1.9, mb: 2.5 }}>
            ஒரு நல்ல நூலுடன் உங்கள் புதிய பயணத்தைத் தொடங்குங்கள்.
          </Typography>
          <Button component={Link} to="/books" variant="contained" size="medium" color="secondary" endIcon={<ArrowForwardRoundedIcon />} sx={{ minHeight: 46, fontWeight: 800, color: NAVY }}>
            நூல்களை ஆராயுங்கள்
          </Button>
        </Paper>
      </Container>
    </Box>
  );
};

export default About;
