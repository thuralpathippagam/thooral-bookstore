import { useEffect, useState } from "react";
import { Box } from "@mui/material";
import { getSiteContent, type SiteContent } from "../services/adminService";

const fallback: SiteContent["announcement"] = {
  enabled: true,
  messages: ["புத்தகம் வாங்கும் அனைவருக்கும் புத்தகத்துடன் விதைப்பந்து அன்பளிப்பாக அனுப்பி வைக்கப்படும். 🌱📚"],
  speed: 24,
  fontSize: 13,
  textColor: "#FFFFFF",
  backgroundColor: "#172554",
};

const AnnouncementBar = () => {
  const [settings, setSettings] = useState(fallback);
  useEffect(() => {
    void getSiteContent()
      .then((content) => setSettings(content.announcement))
      .catch(() => undefined);
  }, []);
  if (!settings.enabled || settings.messages.length === 0) return null;
  return (
    <Box
      role="region"
      aria-label="சிறப்பு அறிவிப்பு"
      tabIndex={0}
      sx={{
        overflow: "hidden",
        bgcolor: settings.backgroundColor,
        color: settings.textColor,
        whiteSpace: "nowrap",
        py: 0.85,
        "&:hover .ticker-track, &:focus-within .ticker-track": {
          animationPlayState: "paused",
        },
        "@keyframes announcement-scroll": {
          from: { transform: "translateX(0)" },
          to: { transform: "translateX(-50%)" },
        },
        "@media (prefers-reduced-motion: reduce)": {
          whiteSpace: "normal",
          textAlign: "center",
          px: 2,
          "& .ticker-track": {
            animation: "none !important",
            display: "block",
            minWidth: 0,
          },
          "& .ticker-duplicate": {
            display: "none",
          },
        },
      }}
    >
      <Box
        className="ticker-track"
        sx={{
          display: "inline-flex",
          minWidth: "max-content",
          animation: `announcement-scroll ${settings.speed}s linear infinite`,
          willChange: "transform",
        }}
      >
        {[...settings.messages, ...settings.messages].map((message, index) => (
          <Box
            component="span"
            key={`${index}-${message}`}
            className={index >= settings.messages.length ? "ticker-duplicate" : undefined}
            aria-hidden={index >= settings.messages.length ? "true" : undefined}
            sx={{ fontSize: `${settings.fontSize}px`, fontWeight: 650, px: { xs: 3, md: 6 } }}
          >
            {message}
            <Box component="span" aria-hidden="true" sx={{ ml: { xs: 3, md: 6 }, opacity: 0.55 }}>
              ◆
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
};
export default AnnouncementBar;
