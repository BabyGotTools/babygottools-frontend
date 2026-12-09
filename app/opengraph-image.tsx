import { ImageResponse } from "next/og";
import { TOOL_COUNT } from "@/lib/catalog";

/**
 * Default share image (tool and hub pages reuse it through Next's metadata
 * file convention). Same palette as styles/themes.css: white, ink and mint.
 */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Baby Got Tools — free PDF, image and text tools that keep your files on your device";

const INK = "#232323";
const MINT = "#a1ffcb";
const MINT_INK = "#0b3d2a";
const GREY = "#50504e";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#ffffff",
          color: INK,
          padding: "72px 80px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              display: "flex",
              width: 64,
              height: 64,
              borderRadius: 18,
              background: MINT,
              color: MINT_INK,
              alignItems: "center",
              justifyContent: "center",
              fontSize: 42,
              fontWeight: 700,
              paddingBottom: 6,
            }}
          >
            b
          </div>
          <div style={{ display: "flex", fontSize: 36, letterSpacing: -1 }}>Baby Got Tools</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 76, lineHeight: 1.04, letterSpacing: -3, maxWidth: 940 }}>
            PDF, image and text tools that keep your files on your device.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, color: GREY }}>
          <div
            style={{
              display: "flex",
              padding: "10px 22px",
              borderRadius: 9999,
              background: MINT,
              color: MINT_INK,
            }}
          >
            {TOOL_COUNT} free tools
          </div>
          <div style={{ display: "flex" }}>Nothing uploaded · No account</div>
        </div>
      </div>
    ),
    size
  );
}
