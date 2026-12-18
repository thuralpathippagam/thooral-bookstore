import { Typography, type SxProps, type Theme } from "@mui/material";
import { useEffect, type ReactNode } from "react";

export default function PageTitle({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) {
  useEffect(() => {
    if (typeof children === "string" && children.trim()) {
      const prev = document.title;
      document.title = `${children.trim()} | தூறல் பதிப்பகம்`;
      return () => {
        document.title = prev;
      };
    }
  }, [children]);

  return (
    <Typography
      component="h1"
      sx={[
        {
          fontSize: { xs: 22, sm: 24, md: 28 },
          fontWeight: 700,
          lineHeight: 1.65,
          color: "primary.dark",
          overflowWrap: "anywhere",
          wordBreak: "break-word",
          mb: 3,
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      {children}
    </Typography>
  );
}
