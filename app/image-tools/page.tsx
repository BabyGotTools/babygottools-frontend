import type { Metadata } from "next";
import { imageTools } from "@/data/imageTools";
import DeveloperToolsHubClient from "@/features/developer-tools/DeveloperToolsHubClient";
import { toolItemListLd, breadcrumbLd, JsonLdScript } from "@/lib/jsonld";
import { OG_IMAGE } from "@/lib/site";
import { toDevToolHubCard } from "@/data/devToolTypes";

/* The hub receives slim card projections — the full registry (FAQs,
 * capabilities, metrics) stays server-side so the client payload stays small. */
const hubCards = imageTools.map(toDevToolHubCard);

export const metadata: Metadata = {
  title: {
    absolute: `Image & Media Tools — ${imageTools.length} Free In-Browser Utilities | Baby Got Tools`,
  },
  description:
    "Edit, convert and create images right in your browser: PNG to JPG and WebP converters, compression, crop and resize, filters and effects, text and watermarks, GIF maker, screenshot mockups, background removal, favicons, app icons and social media images. Zero uploads.",
  alternates: { canonical: "/image-tools" },
  openGraph: {
    title: "Image & Media Tools — Baby Got Tools",
    description: `${imageTools.length} client-side image tools — converters, compression, editing, effects, GIFs, mockups, icons and social media images — running entirely inside your browser.`,
    type: "website",
    url: "/image-tools",
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image" },
};

export default function ImageToolsHubPage() {
  return (
    <>
      <JsonLdScript
        node={breadcrumbLd([
          { name: "Home", url: "/" },
          { name: "Image & Media Tools" },
        ])}
      />
      <JsonLdScript
        node={toolItemListLd(
          "Image & Media Tools",
          imageTools.map((t) => ({ title: t.alias ?? t.title, slug: t.slug }))
        )}
      />
      <DeveloperToolsHubClient
        tools={hubCards}
        breadcrumbLabel="Image & Media Tools"
        title="Image & Media Tools"
        intro="Everything for images, without uploading them anywhere: convert between PNG, JPG, WebP and AVIF, compress and resize, crop, rotate and edit photos, add filters, text, captions and watermarks, make GIFs, screenshot mockups, favicons and app icons, remove plain backgrounds, and make social media images at each platform's exact size — all done by your browser on your device."
        searchPlaceholder={`Search ${imageTools.length} image tools — try “png to jpg”, “gif”, “watermark”…`}
        searchAriaLabel="Search image tools"
        stats={[
          { label: "ACTIVE UTILITIES", value: String(imageTools.length), icon: "grid_view" },
          { label: "NETWORK LOG", value: "0 requests", icon: "cloud_off" },
          { label: "CODECS", value: "WASM", icon: "memory" },
        ]}
        categories={[]}
        categoryLabel="Image & Media Tools"
        offlineNote={{
          title: "Your images never leave your device",
          body: "Every tool on this hub decodes, edits and re-encodes images through the browser's own Canvas and WebAssembly engines. Open the Network panel while working — you will see zero outbound requests.",
        }}
      />
    </>
  );
}
