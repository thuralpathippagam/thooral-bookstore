export const typography = {
  fontFamily: ["Noto Sans Tamil", "Latha", "Nirmala UI", "sans-serif"].join(","),

  h1: {
    fontSize: "clamp(1.8rem, 3.5vw, 2.75rem)",
    fontWeight: 700,
    lineHeight: 1.55,
  },

  h2: {
    fontSize: "clamp(1.5rem, 2.6vw, 2rem)",
    fontWeight: 700,
    lineHeight: 1.6,
  },

  h3: {
    fontSize: "1.5rem",
    fontWeight: 600,
    lineHeight: 1.65,
  },

  h4: {
    fontSize: "1.25rem",
    fontWeight: 600,
    lineHeight: 1.65,
  },

  body1: {
    fontSize: "1rem",
    lineHeight: 1.85,
  },

  body2: {
    fontSize: "0.875rem",
    lineHeight: 1.75,
  },

  button: {
    textTransform: "none" as const,
    fontWeight: 600,
  },
};
