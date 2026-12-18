import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Box, IconButton, Stack, useMediaQuery } from "@mui/material";
import type { SiteContent } from "../services/adminService";

export default function HeroCarousel({ hero, children }: { hero: SiteContent["hero"]; children: ReactNode }) {
  const slides = (hero.slides || []).filter((slide) => slide.enabled && slide.imageUrl);
  const count = slides.length + 1;
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const track = useRef<HTMLDivElement>(null);
  const [slideHeight, setSlideHeight] = useState<number>();
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const active = index % count;
  const playing = !reducedMotion;
  const move = (step: number) => setIndex((current) => (current + step + count) % count);

  useLayoutEffect(() => {
    const slide = track.current?.children[active];
    if (!slide) return;
    const measure = () => setSlideHeight(slide.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(slide);
    return () => observer.disconnect();
  }, [active, count]);

  useEffect(() => {
    const visibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", visibility);
    return () => document.removeEventListener("visibilitychange", visibility);
  }, []);
  useEffect(() => {
    if (count < 2 || !playing || hovered || focused || hidden) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), 5000);
    return () => window.clearInterval(timer);
  }, [count, playing, hovered, focused, hidden, index]);

  return <Box sx={{ position: "relative" }} component="section" aria-label="Bookstore highlights" aria-roledescription="carousel"
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocusCapture={() => setFocused(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    onKeyDown={(event) => { if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); } if (event.key === "ArrowRight") { event.preventDefault(); move(1); } }}>
    <Box sx={{ position: "relative", overflow: "hidden", height: slideHeight, bgcolor: "#F3F0E9", touchAction: "pan-y" }}
      onTouchStart={(event) => { swiped.current = false; touchStart.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }}
      onTouchEnd={(event) => {
        if (!touchStart.current) return;
        const dx = event.changedTouches[0].clientX - touchStart.current.x;
        const dy = event.changedTouches[0].clientY - touchStart.current.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { swiped.current = true; move(dx < 0 ? 1 : -1); }
        touchStart.current = null;
      }} onClickCapture={(event) => { if (swiped.current) { event.preventDefault(); event.stopPropagation(); swiped.current = false; } }}>
      <Box ref={track} sx={{ display: "flex", transform: `translateX(-${active * 100}%)`, transition: reducedMotion ? "none" : "transform 550ms cubic-bezier(.22,.61,.36,1)", alignItems: "flex-start" }}>
        <Box role="group" aria-roledescription="slide" aria-label={`1 of ${count}: Main hero`} aria-hidden={active !== 0} inert={active !== 0} sx={{ flex: "0 0 100%", minWidth: 0 }}>{children}</Box>
        {slides.map((slide, slideIndex) => <Box key={slide.id} role="group" aria-roledescription="slide" aria-label={`${slideIndex + 2} of ${count}: ${slide.label}`} aria-hidden={active !== slideIndex + 1} inert={active !== slideIndex + 1} sx={{ flex: "0 0 100%", minWidth: 0, position: "relative" }}>
          <Box component={slide.link ? "a" : "div"} href={slide.link || undefined} aria-label={slide.link ? slide.label : undefined} sx={{ display: "block", "&:focus-visible": { outline: "3px solid #B97820", outlineOffset: -3 } }}>
            <Box component="img" src={slide.imageUrl} alt={slide.label} loading={slideIndex <= active ? "eager" : "lazy"} draggable={false} sx={{ display: "block", width: "100%", height: "auto" }} />
          </Box>
        </Box>)}
      </Box>
    </Box>
    {count > 1 && <Stack direction="row" aria-label="Choose a slide" sx={{ position: "absolute", bottom: { xs: 10, md: 16 }, left: "50%", transform: "translateX(-50%)", zIndex: 2, maxWidth: "calc(100% - 24px)", px: 0.5, alignItems: "center", justifyContent: "center", flexWrap: "wrap", borderRadius: 6, bgcolor: "rgba(15,23,42,.38)", backdropFilter: "blur(6px)" }}>
      {Array.from({ length: count }, (_, dot) => <IconButton key={dot} aria-label={`காட்சி ${dot + 1}-க்குச் செல்க`} aria-current={dot === active ? "true" : undefined} onClick={() => setIndex(dot)} sx={{ width: 36, height: 40, "&:focus-visible": { outline: "2px solid white", outlineOffset: -2 } }}><Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: dot === active ? "#FFFFFF" : "rgba(255,255,255,.45)", transform: dot === active ? "scale(1.25)" : "scale(1)", transition: reducedMotion ? "none" : "background-color 200ms, transform 200ms" }} /></IconButton>)}
    </Stack>}
  </Box>;
}
