// White-label brand strings. Colors live as CSS variables at the top of src/reference-ui.scss.
// shortcut: one brand per build via env vars; move to a per-operator config fetched at launch when there are several operators.
export const brand = {
  name: process.env.REACT_APP_BRAND_NAME || "SkyRush",
  crashLabel: process.env.REACT_APP_BRAND_CRASH_LABEL || "CRASHED",
  modeLabel: process.env.REACT_APP_BRAND_MODE_LABEL || "DEMO",
} as const;
