import { Box, keyframes } from "@mui/material";

const heroDrizzle = keyframes`
  0% {
    transform: translate3d(0, 0, 0) rotate(12deg);
    opacity: 0;
  }

  12% {
    opacity: var(--drop-opacity);
  }

  88% {
    opacity: var(--drop-opacity);
  }

  100% {
    transform: translate3d(-28px, 620px, 0) rotate(12deg);
    opacity: 0;
  }
`;

const pageDrizzle = keyframes`
  0% {
    transform: translate3d(0, 0, 0) rotate(12deg);
    opacity: 0;
  }

  8% {
    opacity: var(--drop-opacity);
  }

  92% {
    opacity: var(--drop-opacity);
  }

  100% {
    transform: translate3d(-40px, calc(100vh + 80px), 0) rotate(12deg);
    opacity: 0;
  }
`;

type RainEffectProps = {
  /** "hero" = light drops inside the dark hero banner; "page" = subtle navy drops across the whole viewport */
  variant?: "hero" | "page";
};

const RainEffect = ({ variant = "hero" }: RainEffectProps) => {
  const isPage = variant === "page";
  const drops = Array.from({ length: isPage ? 44 : 36 });

  return (
    <Box
      aria-hidden="true"
      sx={{
        position: isPage ? "fixed" : "absolute",
        inset: 0,
        width: "100%",
        height: isPage ? "100vh" : "100%",
        overflow: "hidden",
        pointerEvents: "none",
        // Page rain floats above content but stays below the sticky header, menus and dialogs
        zIndex: isPage ? 1000 : 1,

        ...(isPage
          ? {}
          : {
              maskImage:
                "linear-gradient(to bottom, transparent, black 8%, black 92%, transparent)",
              WebkitMaskImage:
                "linear-gradient(to bottom, transparent, black 8%, black 92%, transparent)",
            }),

        "@media (prefers-reduced-motion: reduce)": {
          display: "none",
        },
      }}
    >
      {drops.map((_, index) => {
        const depth = index % 3;

        const width = depth === 0 ? 1 : depth === 1 ? 1.5 : 2;

        const height =
          depth === 0
            ? 14 + (index % 5)
            : depth === 1
              ? 18 + (index % 6)
              : 22 + (index % 7);

        const baseDuration =
          depth === 0
            ? 3.4 + (index % 5) * 0.22
            : depth === 1
              ? 2.7 + (index % 6) * 0.18
              : 2.2 + (index % 5) * 0.16;

        // Drops travel the full viewport on the page variant, so give them more time
        const duration = isPage ? baseDuration * 1.9 : baseDuration;

        const opacity = isPage
          ? depth === 0
            ? 0.14
            : depth === 1
              ? 0.2
              : 0.26
          : depth === 0
            ? 0.22
            : depth === 1
              ? 0.34
              : 0.46;

        const left = (index * 37.3) % 100;
        const delay = -((index * 0.47) % (isPage ? 8 : 5));

        const background = isPage
          ? `linear-gradient(180deg, rgba(23,37,84,0), rgba(30,64,175,0.55) 45%, rgba(23,37,84,0.75))`
          : `linear-gradient(180deg, rgba(255,255,255,0), rgba(186,220,248,0.7) 40%, rgba(120,185,235,0.9))`;

        return (
          <Box
            key={index}
            sx={{
              position: "absolute",
              top: isPage ? "-40px" : "-28px",
              left: `${left}%`,
              width: `${width}px`,
              height: `${height}px`,
              "--drop-opacity": opacity,
              borderRadius: "999px",
              background,
              willChange: "transform, opacity",
              animation: `${isPage ? pageDrizzle : heroDrizzle} ${duration}s linear infinite`,
              animationDelay: `${delay}s`,
            }}
          />
        );
      })}
    </Box>
  );
};

export default RainEffect;
