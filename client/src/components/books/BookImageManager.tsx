import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, IconButton, Stack, Typography } from "@mui/material";
import AddPhotoAlternateOutlinedIcon from "@mui/icons-material/AddPhotoAlternateOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import KeyboardArrowLeftIcon from "@mui/icons-material/KeyboardArrowLeft";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight";
import type { BookImageSelection } from "../../utils/bookImages";
import { cloudinaryImageUrl } from "../../utils/bookImages";

interface BookImageManagerProps {
  images: BookImageSelection[];
  onChange: (images: BookImageSelection[]) => void;
}

const MAX_IMAGES = 5;

const BookImageManager = ({ images, onChange }: BookImageManagerProps) => {
  const previewUrls = useRef(new Set<string>());
  const [error, setError] = useState("");

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const addFiles = (files: FileList | null) => {
    if (!files?.length) return;
    const remaining = MAX_IMAGES - images.length;
    if (files.length > remaining) {
      setError(`You can add up to ${MAX_IMAGES} images. ${remaining} slot(s) remaining.`);
      return;
    }
    const selected = Array.from(files);
    if (selected.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setError("Choose JPEG, PNG, or WebP images no larger than 5 MB each.");
      return;
    }
    setError("");
    onChange([...images, ...selected.map((file) => ({ kind: "upload" as const, file, previewUrl: createPreview(file) }))]);
  };

  const replaceImage = (index: number, file: File | undefined) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPEG, PNG, or WebP image no larger than 5 MB.");
      return;
    }
    setError("");
    onChange(images.map((image, imageIndex) => imageIndex === index ? { kind: "upload", file, previewUrl: createPreview(file) } : image));
  };

  const moveImage = (index: number, offset: number) => {
    const nextIndex = index + offset;
    if (nextIndex < 0 || nextIndex >= images.length) return;
    const next = [...images];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    onChange(next);
  };

  const createPreview = (file: File) => {
    const url = URL.createObjectURL(file);
    previewUrls.current.add(url);
    return url;
  };

  return (
    <Box>
      <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1, mb: 1 }}>
        <Box>
          <Typography sx={{ fontWeight: 700 }}>Book images ({images.length}/{MAX_IMAGES})</Typography>
          <Typography variant="caption" color="text.secondary">The first image is the primary cover. Dragging is not required; use the arrow buttons to reorder.</Typography>
        </Box>
        <Button component="label" variant="outlined" startIcon={<AddPhotoAlternateOutlinedIcon />} disabled={images.length >= MAX_IMAGES}>
          Add images
          <input hidden multiple accept="image/jpeg,image/png,image/webp" type="file" onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }} />
        </Button>
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 1 }} onClose={() => setError("")}>{error}</Alert>}
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap" }}>
        {images.map((image, index) => {
          const src = image.kind === "existing" ? cloudinaryImageUrl(image.image.url, 240) : image.previewUrl;
          return (
            <Box key={image.kind === "existing" ? `${image.image.publicId}-${image.image.url}-${index}` : `${image.file.name}-${image.file.lastModified}-${index}`} sx={{ width: 120, p: 1, border: 1, borderColor: index === 0 ? "primary.main" : "divider", borderRadius: 2, position: "relative" }}>
              <Box component="img" src={src} alt={index === 0 ? "Primary book cover preview" : `Book image ${index + 1} preview`} loading="lazy" sx={{ width: "100%", height: 128, objectFit: "contain", bgcolor: "action.hover", borderRadius: 1 }} />
              <Typography variant="caption" noWrap sx={{ display: "block", mt: 0.5, fontWeight: index === 0 ? 700 : 400 }}>{index === 0 ? "Primary cover" : `Image ${index + 1}`}</Typography>
              <Stack direction="row" sx={{ justifyContent: "space-between", mt: 0.5 }}>
                <Stack direction="row">
                  <IconButton size="small" aria-label={`Move image ${index + 1} left`} disabled={index === 0} onClick={() => moveImage(index, -1)}><KeyboardArrowLeftIcon fontSize="small" /></IconButton>
                  <IconButton size="small" aria-label={`Move image ${index + 1} right`} disabled={index === images.length - 1} onClick={() => moveImage(index, 1)}><KeyboardArrowRightIcon fontSize="small" /></IconButton>
                </Stack>
                <IconButton size="small" aria-label={`Remove image ${index + 1}`} color="error" onClick={() => onChange(images.filter((_, imageIndex) => imageIndex !== index))}><DeleteOutlineIcon fontSize="small" /></IconButton>
              </Stack>
              <Button component="label" size="small" fullWidth>Replace
                <input hidden accept="image/jpeg,image/png,image/webp" type="file" onChange={(event) => { replaceImage(index, event.target.files?.[0]); event.target.value = ""; }} />
              </Button>
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
};

export default BookImageManager;
