/** Pure specs for the App Icon Generator: iOS, Android and web app icon sets. */

export interface IosIcon {
  idiom: "iphone" | "ipad" | "ios-marketing";
  /** Size in points. */
  size: number;
  scale: 1 | 2 | 3;
}

/** The full classic iOS/iPadOS set, which every Xcode version accepts. */
export const IOS_ICONS: IosIcon[] = [
  { idiom: "iphone", size: 20, scale: 2 }, { idiom: "iphone", size: 20, scale: 3 },
  { idiom: "iphone", size: 29, scale: 2 }, { idiom: "iphone", size: 29, scale: 3 },
  { idiom: "iphone", size: 40, scale: 2 }, { idiom: "iphone", size: 40, scale: 3 },
  { idiom: "iphone", size: 60, scale: 2 }, { idiom: "iphone", size: 60, scale: 3 },
  { idiom: "ipad", size: 20, scale: 1 }, { idiom: "ipad", size: 20, scale: 2 },
  { idiom: "ipad", size: 29, scale: 1 }, { idiom: "ipad", size: 29, scale: 2 },
  { idiom: "ipad", size: 40, scale: 1 }, { idiom: "ipad", size: 40, scale: 2 },
  { idiom: "ipad", size: 76, scale: 1 }, { idiom: "ipad", size: 76, scale: 2 },
  { idiom: "ipad", size: 83.5, scale: 2 },
  { idiom: "ios-marketing", size: 1024, scale: 1 },
];

export const iosPixels = (i: IosIcon) => Math.round(i.size * i.scale);
/** One file per pixel size; entries that share a size share the file. */
export const iosFile = (px: number) => `icon-${px}.png`;

export function iosContentsJson(): string {
  return JSON.stringify(
    {
      images: IOS_ICONS.map((i) => ({ filename: iosFile(iosPixels(i)), idiom: i.idiom, scale: `${i.scale}x`, size: `${i.size}x${i.size}` })),
      info: { author: "xcode", version: 1 },
    },
    null,
    2
  );
}

export const ANDROID_DENSITIES: { dir: string; launcher: number; foreground: number }[] = [
  { dir: "mipmap-mdpi", launcher: 48, foreground: 108 },
  { dir: "mipmap-hdpi", launcher: 72, foreground: 162 },
  { dir: "mipmap-xhdpi", launcher: 96, foreground: 216 },
  { dir: "mipmap-xxhdpi", launcher: 144, foreground: 324 },
  { dir: "mipmap-xxxhdpi", launcher: 192, foreground: 432 },
];

export const ADAPTIVE_XML = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;

export const backgroundXml = (color: string) => `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${color.toUpperCase()}</color>
</resources>
`;

export const PWA_ICONS: { file: string; size: number; maskable: boolean }[] = [
  { file: "icon-192.png", size: 192, maskable: false },
  { file: "icon-512.png", size: 512, maskable: false },
  { file: "icon-maskable-192.png", size: 192, maskable: true },
  { file: "icon-maskable-512.png", size: 512, maskable: true },
  { file: "apple-touch-icon.png", size: 180, maskable: false },
];

export function pwaManifestIcons(base = "/icons/"): string {
  const icons = PWA_ICONS.filter((p) => p.file !== "apple-touch-icon.png").map((p) => ({ src: `${base}${p.file}`, sizes: `${p.size}x${p.size}`, type: "image/png", ...(p.maskable ? { purpose: "maskable" } : {}) }));
  return JSON.stringify({ icons }, null, 2);
}

/**
 * Safe areas, as the fraction of the canvas the artwork should fit in:
 * Android adaptive foreground shows the middle 72/108 and guarantees only a 66/108 circle;
 * PWA maskable icons guarantee a circle of 80%.
 */
export const SAFE = { androidForeground: 66 / 108, maskable: 0.8 } as const;
