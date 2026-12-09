import type { Metadata } from "next";
import { OG_IMAGE } from "@/lib/site";
import { TOOL_COUNT } from "@/lib/catalog";
import HomePage from "@/components/pages/HomePage";

const TITLE = "Baby Got Tools — Free Online PDF, Image & Text Tools";
const DESCRIPTION = `${TOOL_COUNT} free online tools for PDFs, images, text and code: merge PDFs, compress photos, count words, format JSON. Everything runs in your browser, with no upload and no sign-up.`;

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    url: "/",
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image", images: [OG_IMAGE.url] },
};

export default function Page() {
  return <HomePage />;
}
