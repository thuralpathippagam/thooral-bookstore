import { useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, Stack, TextField, Typography } from "@mui/material";
import type { HeroSlide } from "../services/adminService";

export const ImagePreview = ({ file, url, label }: { file?: File; url: string; label: string }) => {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const objectUrl = file ? URL.createObjectURL(file) : url;
    if (image.current) image.current.src = objectUrl;
    return () => { if (file) URL.revokeObjectURL(objectUrl); };
  }, [file, url]);
  return file || url ? <Box component="img" ref={image} alt={label} sx={{ width: "100%", height: 200, objectFit: "contain", bgcolor: "#F3F0E9", borderRadius: 2 }} /> : null;
};

export default function HeroSlidesEditor({ slides, files, disabled, onChange, onFilesChange }: {
  slides: HeroSlide[]; files: Record<string, File>; disabled: boolean;
  onChange: (slides: HeroSlide[]) => void; onFilesChange: (files: Record<string, File>) => void;
}) {
  const [error, setError] = useState("");
  const validate = (selected: File[]) => {
    if (selected.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setError("Choose JPG, PNG, or WebP images, up to 5 MB each."); return false;
    }
    setError(""); return true;
  };
  const add = (selected: File[]) => {
    if (slides.length + selected.length > 10) { setError("You can add up to 10 promotional slides."); return; }
    if (!validate(selected)) return;
    const nextFiles = { ...files };
    const additions = selected.map((file) => {
      const id = crypto.randomUUID(); nextFiles[id] = file;
      return { id, imageUrl: "", imagePublicId: "", label: file.name.replace(/\.[^.]+$/, ""), link: "", enabled: true };
    });
    onFilesChange(nextFiles); onChange([...slides, ...additions]);
  };
  const update = (id: string, values: Partial<HeroSlide>) => onChange(slides.map((slide) => slide.id === id ? { ...slide, ...values } : slide));
  const move = (index: number, step: number) => {
    const next = [...slides]; [next[index], next[index + step]] = [next[index + step], next[index]]; onChange(next);
  };
  return <Stack spacing={2} sx={{ mt: 4 }}>
    <Typography variant="h6" sx={{ fontWeight: 800 }}>Promotional slides</Typography>
    <Typography color="text.secondary">The main hero appears first, followed by these images in order. Use them for offers, events, and upcoming books. Images scale to the screen width with automatic height, keeping the complete image visible without cropping. Use matching landscape dimensions and large text for mobile readability.</Typography>
    {error && <Alert severity="error">{error}</Alert>}
    {slides.map((slide, index) => <Box key={slide.id} sx={{ p: 2, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
      <Stack spacing={2}>
        <Typography sx={{ fontWeight: 700 }}>Slide {index + 2}{!slide.enabled ? " (hidden)" : ""}</Typography>
        <ImagePreview file={files[slide.id]} url={slide.imageUrl} label={slide.label} />
        <TextField required label="Slide label / image description" value={slide.label} disabled={disabled} onChange={(e) => update(slide.id, { label: e.target.value })} slotProps={{ htmlInput: { maxLength: 200 } }} />
        <TextField label="Link (optional)" placeholder="/books or https://example.com/event" value={slide.link} disabled={disabled} onChange={(e) => update(slide.id, { link: e.target.value })} />
        <FormControlLabel label="Show on homepage" control={<Checkbox checked={slide.enabled} disabled={disabled} onChange={(e) => update(slide.id, { enabled: e.target.checked })} />} />
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
          <Button component="label" disabled={disabled}>Replace image<input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const file = e.target.files?.[0]; if (file && validate([file])) onFilesChange({ ...files, [slide.id]: file }); e.target.value = ""; }} /></Button>
          <Button disabled={disabled || index === 0} onClick={() => move(index, -1)}>Move up</Button>
          <Button disabled={disabled || index === slides.length - 1} onClick={() => move(index, 1)}>Move down</Button>
          <Button color="error" disabled={disabled} onClick={() => { onChange(slides.filter((item) => item.id !== slide.id)); const next = { ...files }; delete next[slide.id]; onFilesChange(next); }}>Remove</Button>
        </Stack>
      </Stack>
    </Box>)}
    <Button component="label" variant="outlined" disabled={disabled || slides.length >= 10}>Add slide images<input hidden multiple type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { add(Array.from(e.target.files || [])); e.target.value = ""; }} /></Button>
    <Typography variant="caption" color="text.secondary">{slides.length}/10 promotional slides. JPG, PNG, or WebP, up to 5 MB each. Save hero changes to publish.</Typography>
  </Stack>;
}
