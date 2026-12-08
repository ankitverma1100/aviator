// White-label brand strings. Colors live as CSS variables at the top of src/reference-ui.scss.
// shortcut: one brand per build via env vars; move to a per-operator config fetched at launch when there are several operators.
export const brand = {
  name: process.env.REACT_APP_BRAND_NAME || "SPRIBE",
  crashLabel: process.env.REACT_APP_BRAND_CRASH_LABEL || "FLEW AWAY!",
  modeLabel: process.env.REACT_APP_BRAND_MODE_LABEL || "DEMO",
  // Year on the waiting-screen "Official Game" badge.
  since: process.env.REACT_APP_BRAND_SINCE || "2019",
  // Logo shown alone on the waiting screen in place of the brand logo.
  // Path under public/, e.g. "/partners/ufc.svg". Empty falls back to the brand logo.
  partnerLogo: process.env.REACT_APP_PARTNER_LOGO || "/partners/ufc.svg",
  partnerName: process.env.REACT_APP_PARTNER_NAME || "UFC",
} as const;
