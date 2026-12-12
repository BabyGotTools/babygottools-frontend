/**
 * Builds the document shown in a form tool's live preview iframe.
 *
 * The iframe is sandboxed with no permissions (no scripts, no same-origin), and the document carries its
 * own Content-Security-Policy: inline styles, data: images and fonts, nothing else, unless the tool lists
 * font stylesheets (font pairing), which are then the only remote origins allowed.
 */
export interface PreviewInput {
  html: string;
  css: string;
  bg?: string;
  fonts?: string[];
}

const origin = (url: string) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.origin : null;
  } catch {
    return null;
  }
};

/** Escape text for an HTML attribute value. */
const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export function previewDoc({ html, css, bg, fonts = [] }: PreviewInput): string {
  const safeFonts = fonts.filter((f) => origin(f));
  const styleOrigins = [...new Set(safeFonts.map((f) => origin(f)!))];
  /* Google Fonts serves CSS from one host and the font files from another. */
  const fontOrigins = styleOrigins.includes("https://fonts.googleapis.com") ? ["https://fonts.gstatic.com"] : [];
  const csp = [
    "default-src 'none'",
    `style-src 'unsafe-inline'${styleOrigins.map((o) => " " + o).join("")}`,
    "img-src data:",
    `font-src data:${fontOrigins.map((o) => " " + o).join("")}`,
  ].join("; ");
  /* A stray </style> in generated CSS must not end the style element early. */
  const safeCss = css.replace(/<\/style/gi, "<\\/style");
  const links = safeFonts.map((f) => `<link rel="stylesheet" href="${attr(f)}">`).join("");
  const base =
    "*,*::before,*::after{box-sizing:border-box}html,body{margin:0;min-height:100%}" +
    `body{display:grid;place-items:center;min-height:100vh;padding:24px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:${bg ?? "#f4f4f5"}}`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${attr(csp)}">${links}<style>${base}${safeCss}</style></head><body>${html}</body></html>`;
}
