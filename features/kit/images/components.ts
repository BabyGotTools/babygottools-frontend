/** Image tools: each component is loaded on its own; preset pages pick a named export from a shared editor. */
import type { ComponentType } from "react";

type Loader = () => Promise<{ default: ComponentType }>;
type Mod = Record<string, unknown>;

const from = (load: () => Promise<Mod>, name: string): Loader => () => load().then((m) => ({ default: m[name] as ComponentType }));
const converter = () => import("./components/ImageConverter") as Promise<Mod>;
const effects = () => import("./components/EffectsEditor") as Promise<Mod>;

const studio = () => import("./components/ScreenshotStudio") as Promise<Mod>;
const STUDIO = ["ScreenshotStudioAll", "BrowserMockup", "MacosWindowFrame", "WindowsWindowFrame", "PhoneMockup", "LaptopMockup"];
const CONVERTERS = ["ImageConvert", "PngToJpg", "JpgToPng", "PngToWebp", "JpgToWebp", "WebpToJpg", "WebpToPng", "AvifToJpg", "AvifToPng", "GifToPng", "BmpToPng"];
const EFFECTS = ["ImageEffects", "GrayscaleImage", "SepiaFilter", "InvertImage", "ThresholdImage", "PosterizeImage", "SolarizeImage", "GammaCorrection", "HueShift", "ColorizeImage", "DuotoneGenerator", "BlurImage", "SharpenImage", "EdgeDetection", "EmbossImage", "FilmGrain", "VignetteEffect", "HalftoneGenerator", "PixelArtMaker", "PhotoToSketch"];

export const COMPONENTS: Record<string, Loader> = {
  ...Object.fromEntries(CONVERTERS.map((n) => [n, from(converter, n)])),
  ...Object.fromEntries(EFFECTS.map((n) => [n, from(effects, n)])),
  ...Object.fromEntries(STUDIO.map((n) => [n, from(studio, n)])),
  FilmLooks: () => import("./components/FilmLooks"),
  ImageCrop: () => import("./components/ImageCrop"),
  ImageTransform: () => import("./components/ImageTransform"),
  ImageRotate: () => import("./components/ImageRotate"),
  ImageSplit: () => import("./components/ImageSplit"),
  RoundedCorners: from(() => import("./components/Frame") as Promise<Mod>, "RoundedCorners"),
  ImageBorder: from(() => import("./components/Frame") as Promise<Mod>, "ImageBorder"),
  ImageCombine: from(() => import("./components/Layouts") as Promise<Mod>, "ImageCombine"),
  ContactSheet: from(() => import("./components/Layouts") as Promise<Mod>, "ContactSheet"),
  SpriteSheet: from(() => import("./components/Layouts") as Promise<Mod>, "SpriteSheet"),
  AddTextToImage: from(() => import("./components/TextTools") as Promise<Mod>, "AddTextToImage"),
  AddCaption: from(() => import("./components/TextTools") as Promise<Mod>, "AddCaption"),
  MemeGenerator: from(() => import("./components/TextTools") as Promise<Mod>, "MemeGenerator"),
  ImageWatermark: () => import("./components/Watermark"),
  ImageRedact: () => import("./components/Redact"),
  RemoveBackground: from(() => import("./components/Background") as Promise<Mod>, "RemoveBackground"),
  GreenScreenRemover: from(() => import("./components/Background") as Promise<Mod>, "GreenScreenRemover"),
  SignatureExtractor: from(() => import("./components/Background") as Promise<Mod>, "SignatureExtractor"),
  GifMaker: () => import("./components/GifMaker"),
  ImageCompare: () => import("./components/ImageCompare"),
  ImageDimensions: () => import("./components/ImageDimensions"),
  ImageToAscii: () => import("./components/ImageToAscii"),
  ImageViewer: () => import("./components/ImageViewer"),
  PlaceholderImage: () => import("./components/PlaceholderImage"),
  TextFavicon: () => import("./components/TextFavicon"),
  AppIconGenerator: () => import("./components/AppIconGenerator"),
  PhotoEditor: () => import("./components/PhotoEditor"),
};
