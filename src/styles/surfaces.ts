import { Theme } from "@mui/material/styles";

// Shared look for the floating menus and the surfaces that sit beside them.
export const RADIUS = "26px";
export const RADIUS_INNER = "18px";
export const ACCENT_GRADIENT = "linear-gradient(135deg, #8b6be0, #5b46b8)";

export const surface = (theme: Theme) => {
  const dark = theme.palette.mode === "dark";
  return {
    borderRadius: RADIUS,
    backgroundColor: dark ? "rgba(24, 21, 34, 0.82)" : "rgba(255, 255, 255, 0.86)",
    backgroundImage: "none",
    backdropFilter: "blur(20px) saturate(160%)",
    WebkitBackdropFilter: "blur(20px) saturate(160%)",
    border: `1px solid ${dark ? "rgba(255,255,255,0.1)" : "rgba(91,70,184,0.14)"}`,
    boxShadow: dark
      ? "0 12px 32px -12px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.06)"
      : "0 12px 32px -16px rgba(72,58,146,0.35)",
  };
};

export const tile = (theme: Theme) => ({
  borderRadius: RADIUS_INNER,
  backgroundColor: theme.palette.mode === "dark" ? "rgba(255,255,255,0.05)" : "rgba(91,70,184,0.06)",
});
