import { createTheme } from "@mui/material/styles";

import { colors } from "./colors";
import { typography } from "./typography";
import { radius } from "./radius";
import { breakpoints } from "./breakpoints";
import { surfaces } from "./surfaces";

export const theme = createTheme({
  palette: {
    divider: surfaces.border,
    primary: {
      main: colors.primary.main,
      light: colors.primary.light,
      dark: colors.primary.dark,
      contrastText: colors.primary.contrastText,
    },

    secondary: {
      main: colors.secondary.main,
      light: colors.secondary.light,
      dark: colors.secondary.dark,
      contrastText: colors.secondary.contrastText,
    },

    success: {
      main: colors.success.main,
      light: colors.success.light,
      dark: colors.success.dark,
    },

    warning: {
      main: colors.warning.main,
      light: colors.warning.light,
      dark: colors.warning.dark,
    },

    error: {
      main: colors.error.main,
      light: colors.error.light,
      dark: colors.error.dark,
    },

    info: {
      main: colors.info.main,
      light: colors.info.light,
      dark: colors.info.dark,
    },

    background: {
      default: colors.background.default,
      paper: colors.background.paper,
    },

    text: {
      primary: colors.text.primary,
      secondary: colors.text.secondary,
      disabled: colors.text.disabled,
    },
  },

  typography,

  breakpoints: {
    values: {
      xs: breakpoints.mobile,
      sm: breakpoints.tablet,
      md: breakpoints.laptop,
      lg: breakpoints.desktop,
      xl: breakpoints.large,
    },
  },

  shape: {
    borderRadius: radius.md,
  },

  spacing: 8,

  components: {
  MuiCssBaseline: {
    styleOverrides: {
      body: { backgroundColor: surfaces.canvas },
      "::selection": { background: "#F4D69F", color: "#172554" },
      ":focus-visible": { outline: "3px solid #5276CC", outlineOffset: 3 },
      "img": { maxWidth: "100%" },
      "@media (prefers-reduced-motion: reduce)": {
        "*, *::before, *::after": { animationDuration: "0.01ms !important", animationIterationCount: "1 !important", transitionDuration: "0.01ms !important", scrollBehavior: "auto !important" },
      },
    },
  },
  MuiPaper: { styleOverrides: { root: { backgroundImage: "none" }, outlined: { borderColor: surfaces.border } } },
  MuiOutlinedInput: { styleOverrides: { root: { backgroundColor: surfaces.card, minHeight: 48 }, notchedOutline: { borderColor: colors.border.main } } },
  MuiInputLabel: { styleOverrides: { root: { lineHeight: 1.6 } } },
  MuiFormHelperText: { styleOverrides: { root: { lineHeight: 1.7, marginTop: 6 } } },
  MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
  MuiAlert: { styleOverrides: { root: { borderRadius: 12, alignItems: "center" } } },
  MuiTableCell: { styleOverrides: { root: { borderColor: surfaces.border, padding: "14px 16px" }, head: { backgroundColor: surfaces.subtle, color: colors.text.primary, fontWeight: 700 } } },
  MuiTooltip: { defaultProps: { arrow: true } },
  MuiSkeleton: { defaultProps: { animation: "wave" }, styleOverrides: { root: { backgroundColor: surfaces.subtle } } },
  MuiIconButton: { styleOverrides: { root: { minWidth: 40, minHeight: 40 } } },
  MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
  MuiButton: {
    defaultProps: {
      disableElevation: true,
    },

    styleOverrides: {
      root: {
        borderRadius: radius.md,
        textTransform: "none",
        fontWeight: 700,
        minHeight: 44,
        padding: "10px 20px",
        transition: "background-color .18s ease, border-color .18s ease, box-shadow .18s ease",
      },
    },
  },

  MuiTextField: {
    defaultProps: {
      fullWidth: true,
    },

    styleOverrides: {
      root: {
        "& .MuiOutlinedInput-root": {
          borderRadius: radius.md,
        },
      },
    },
  },

  MuiCard: {
    styleOverrides: {
      root: {
        borderRadius: radius.lg,
        border: `1px solid ${surfaces.border}`,
        boxShadow: surfaces.shadow,
      },
    },
  },
},
});
