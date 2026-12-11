/** Client-safe catalogue types and group definitions (no registry imports). */

export type GroupId = "pdf" | "image" | "text" | "dev" | "everyday";

export interface CatalogEntry {
  slug: string;
  title: string;
  desc: string;
  icon: string;
  group: GroupId;
  /** Extra words the search matches on (not shown). */
  keywords: string;
}

export interface CatalogGroup {
  id: GroupId;
  label: string;
  title: string;
  blurb: string;
  href: string | null;
  /** Link text to the hub page. */
  hubLabel?: string;
}

export const GROUPS: CatalogGroup[] = [
  {
    id: "pdf",
    hubLabel: "All PDF tools",
    label: "PDF",
    title: "PDF and documents",
    blurb: "Merge, split, compress and convert PDFs, including scans you need to search.",
    href: "/tools/pdf",
  },
  {
    id: "image",
    hubLabel: "All image tools",
    label: "Images",
    title: "Images",
    blurb: "Shrink photos for email, resize for a profile picture, strip location data before you post.",
    href: "/image-tools",
  },
  {
    id: "text",
    hubLabel: "All text tools",
    label: "Text",
    title: "Text and writing",
    blurb: "Count words for an essay limit, fix capitalisation, compare two drafts line by line.",
    href: "/text-tools",
  },
  {
    id: "dev",
    hubLabel: "All developer tools",
    label: "Developer",
    title: "Developer tools",
    blurb: "Format JSON and SQL, decode a JWT, test a regex, generate UUIDs. Paste in, copy out.",
    href: "/developer-tools",
  },
  {
    id: "everyday",
    hubLabel: "All everyday tools",
    label: "Everyday",
    title: "Everyday",
    blurb: "Convert units, split a bill, count days to a deadline, make a QR code for the menu.",
    href: "/utilities",
  },
];


export const groupLabel = (id: GroupId): string => GROUPS.find((g) => g.id === id)?.label ?? "";
