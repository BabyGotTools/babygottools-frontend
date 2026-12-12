import type { Metadata } from "next";
import { utilityTools } from "@/data/utilityTools";
import DeveloperToolsHubClient from "@/features/developer-tools/DeveloperToolsHubClient";
import { toolItemListLd, breadcrumbLd, JsonLdScript } from "@/lib/jsonld";
import { OG_IMAGE } from "@/lib/site";
import { toDevToolHubCard } from "@/data/devToolTypes";

const hubCards = utilityTools.map(toDevToolHubCard);

export const metadata: Metadata = {
  title: {
    absolute: `Everyday Tools: ${utilityTools.length} Free Calculators, Converters, Invoices and Timers | Baby Got Tools`,
  },
  description:
    "Unit converters, percentage, loan and business calculators, invoices, quotes and receipts, date and time-zone tools, timers, QR codes, barcodes and ZIP and file tools. Free, and they run in your browser.",
  alternates: { canonical: "/utilities" },
  openGraph: {
    title: "Everyday Tools | Baby Got Tools",
    description: `${utilityTools.length} calculators, converters, timers, code generators and file tools that run in your browser.`,
    type: "website",
    url: "/utilities",
    images: [OG_IMAGE],
  },
  twitter: { card: "summary_large_image" },
};

export default function UtilitiesHubPage() {
  return (
    <>
      <JsonLdScript node={breadcrumbLd([{ name: "Home", url: "/" }, { name: "Everyday Tools" }])} />
      <JsonLdScript
        node={toolItemListLd(
          "Everyday Tools",
          utilityTools.map((t) => ({ title: t.alias ?? t.title, slug: t.slug }))
        )}
      />
      <DeveloperToolsHubClient
        tools={hubCards}
        breadcrumbLabel="Everyday Tools"
        title="Everyday Tools"
        intro="Convert units, work out a percentage, a loan payment or a profit margin, count days between dates, check the time in another city, run a timer, make a QR code or barcode, create an invoice, quote or receipt as a PDF, or open, make and inspect ZIPs and other files. Type your numbers and the answer updates as you go."
        searchPlaceholder={`Search ${utilityTools.length} everyday tools, try “loan”, “invoice”, “QR”…`}
        searchAriaLabel="Search everyday tools"
        stats={[
          { label: "TOOLS", value: String(utilityTools.length), icon: "grid_view" },
          { label: "UPLOADS", value: "None", icon: "cloud_off" },
          { label: "RESULTS", value: "Live", icon: "bolt" },
        ]}
        categories={[]}
        categoryLabel="Everyday Tools"
        offlineNote={{
          title: "Your numbers stay in this tab",
          body: "Every calculation on this page happens in your browser. Nothing you type is sent anywhere, and closing the tab clears it.",
        }}
      />
    </>
  );
}
