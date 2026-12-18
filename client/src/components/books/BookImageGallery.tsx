import { useState } from "react";
import { Box, Stack } from "@mui/material";
import AutoStoriesOutlinedIcon from "@mui/icons-material/AutoStoriesOutlined";
import type { BookImage } from "../../services/bookService";
import { cloudinaryImageUrl } from "../../utils/bookImages";

interface BookImageGalleryProps {
  images: BookImage[];
  title: string;
}

const BookImageGallery = ({ images, title }: BookImageGalleryProps) => {
  const imageKey = images.map((image) => image.url).join("|");
  const [selection, setSelection] = useState({ imageKey: "", index: 0 });
  const [failures, setFailures] = useState<{ imageKey: string; urls: string[] }>({ imageKey: "", urls: [] });
  const activeIndex = selection.imageKey === imageKey ? Math.min(selection.index, Math.max(images.length - 1, 0)) : 0;
  const activeImage = images[activeIndex];
  const failedImages = failures.imageKey === imageKey ? failures.urls : [];
  const imageFailed = (url: string) => setFailures((current) => ({
    imageKey,
    urls: current.imageKey === imageKey && current.urls.includes(url) ? current.urls : [...(current.imageKey === imageKey ? current.urls : []), url],
  }));

  return (
    <Box sx={{ width: "100%", maxWidth: 480, mx: "auto", minWidth: 0 }}>
      <Box sx={{ width: "100%", aspectRatio: "3 / 4", display: "grid", placeItems: "center", position: "relative", overflow: "hidden", bgcolor: "background.default", border: 1, borderColor: "divider", borderRadius: 3 }}>
        {activeImage?.url && !failedImages.includes(activeImage.url) ? (
          <Box
            component="img"
            src={cloudinaryImageUrl(activeImage.url, 900)}
            alt={`${title} — படம் ${activeIndex + 1}`}
            onError={() => imageFailed(activeImage.url)}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", objectPosition: "center" }}
          />
        ) : <AutoStoriesOutlinedIcon sx={{ fontSize: 64, color: "text.secondary" }} />}
      </Box>
      {images.length > 1 && (
        <Stack direction="row" spacing={1} role="group" aria-label="நூல் படங்கள்" useFlexGap sx={{ mt: 1, overflowX: "auto", p: 0.5, justifyContent: "safe center" }}>
          {images.map((image, index) => (
            <Box
              key={image._id || `${image.url}-${index}`}
              component="button"
              type="button"
              onClick={() => setSelection({ imageKey, index })}
              aria-label={`படம் ${index + 1}${index === 0 ? " (முதன்மை அட்டை)" : ""}`}
              aria-pressed={activeIndex === index}
              sx={{ width: { xs: 52, sm: 64 }, height: { xs: 70, sm: 86 }, p: 0.5, flexShrink: 0, cursor: "pointer", bgcolor: "background.paper", border: "2px solid", borderColor: activeIndex === index ? "primary.main" : "divider", borderRadius: 1, "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 2 } }}
            >
              {failedImages.includes(image.url) ? <AutoStoriesOutlinedIcon sx={{ color: "text.secondary" }} /> : (
                <Box component="img" src={cloudinaryImageUrl(image.url, 180)} alt="" loading="lazy" decoding="async" onError={() => imageFailed(image.url)} sx={{ width: "100%", height: "100%", objectFit: "contain" }} />
              )}
            </Box>
          ))}
        </Stack>
      )}
    </Box>
  );
};

export default BookImageGallery;
