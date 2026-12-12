/**
 * Kit Image tools (Image hub). Preset pages (PNG to JPG, Grayscale…) open a shared tool with that preset chosen;
 * the owner asked for a page per preset (2026-12-12).
 * Folded in, not built twice: batch-compress / batch-convert / batch-resize → batch-images; image-optimizer →
 * image-compressor; circle-crop → profile-picture-maker; image-color-blindness → color-blindness-simulator;
 * image-to-ico → favicon-generator; remove-white-background → remove-background; image-pixelate → image-redact;
 * screenshot-stitch-horizontal / -vertical → image-combine; batch-crop / batch-rotate → image-transform;
 * image-flip → image-rotate; image-metadata → exif-viewer (Security hub).
 */
import type { KitToolDef } from "./defineKitTool";

const local = (what: string) => `No. ${what} on this device by your browser. Nothing is uploaded, stored or logged.`;
const IMG = local("Your image is processed");
const IMGS = local("Your images are converted");

/* ------------------------------------ converters ------------------------------------ */

interface Pair {
  slug: string;
  from: string;
  to: string;
  icon?: string;
  why: string;
  faqs: { q: string; a: string }[];
  tags: string[];
}

const pair = (p: Pair): KitToolDef => ({
  slug: p.slug,
  title: `${p.from} to ${p.to} Converter`,
  desc: `Convert ${p.from} images to ${p.to}, one or many at once.`,
  heroDesc: `Turn ${p.from} files into ${p.to} at the same size, one image or a whole batch. ${p.why}`,
  icon: p.icon ?? "transform",
  tags: p.tags,
  related: ["image-convert", "batch-images", "image-compressor", "image-resizer"],
  privacy: IMGS,
  faqs: p.faqs,
});

const converterDefs: KitToolDef[] = [
  {
    slug: "image-convert",
    title: "Image Converter",
    desc: "Convert images between PNG, JPG, WebP and AVIF, one or many.",
    heroDesc:
      "Convert any image the browser can open to PNG, JPG, WebP or AVIF, keeping its size. Add one image or a whole batch, then download each file or all of them as a ZIP.",
    icon: "transform",
    tags: ["image converter", "convert image", "convert to webp", "convert to avif", "change image format", "photo converter"],
    related: ["batch-images", "image-compressor", "png-to-jpg", "webp-to-png"],
    privacy: IMGS,
    popularity: 70,
    faqs: [
      { q: "Which format should I pick?", a: "WebP for websites (small, supports transparency), JPG for photos you send to people, PNG for screenshots, logos and anything that needs transparency or exact pixels. AVIF is the smallest but slower to make, and older software can't open it." },
      { q: "Does converting lose quality?", a: "Converting to PNG is lossless. JPG, WebP and AVIF compress the image; at 85% quality the difference is very hard to see. Converting an already-compressed JPG to PNG won't bring back detail it lost." },
      { q: "Can I also resize while converting?", a: "This tool keeps the size. To resize and convert in one go, use the Batch Image Processor." },
    ],
  },
  pair({
    slug: "png-to-jpg",
    from: "PNG",
    to: "JPG",
    why: "JPG files are much smaller for photos; transparent areas are filled with a colour you choose.",
    tags: ["png to jpg", "png to jpeg", "convert png to jpg", "png jpg converter"],
    faqs: [
      { q: "What happens to transparent parts?", a: "JPG can't store transparency, so transparent areas are filled with a colour, white by default. You can pick any colour before converting." },
      { q: "Why is my JPG bigger than the PNG?", a: "For simple graphics with flat colours (logos, icons, screenshots), PNG is often smaller and sharper. JPG is best for photos." },
    ],
  }),
  pair({
    slug: "jpg-to-png",
    from: "JPG",
    to: "PNG",
    why: "PNG is lossless, so further edits and saves don't add compression artefacts.",
    tags: ["jpg to png", "jpeg to png", "convert jpg to png"],
    faqs: [
      { q: "Will the PNG look better than the JPG?", a: "No. Converting keeps exactly what the JPG shows, including any compression blur. It stops further quality loss from repeated saving." },
      { q: "Does it make the background transparent?", a: "No, a JPG has no transparency to keep. To remove a plain background, use Remove Solid Background." },
    ],
  }),
  pair({
    slug: "png-to-webp",
    from: "PNG",
    to: "WebP",
    why: "WebP keeps transparency and is usually far smaller, which makes web pages load faster.",
    tags: ["png to webp", "convert png to webp", "webp converter"],
    faqs: [
      { q: "Does WebP keep transparency?", a: "Yes. Transparent and semi-transparent pixels are kept." },
      { q: "Do all browsers show WebP?", a: "Yes, every current browser does. Some older desktop software and email clients still don't, so keep the PNG if you need it there." },
    ],
  }),
  pair({
    slug: "jpg-to-webp",
    from: "JPG",
    to: "WebP",
    why: "At the same visible quality a WebP photo is typically 25–35% smaller than a JPG.",
    tags: ["jpg to webp", "jpeg to webp", "convert jpg to webp"],
    faqs: [
      { q: "What quality should I use?", a: "75–85% suits most photos on websites. Compare the file sizes in the list after converting." },
      { q: "Is the camera information kept?", a: "No. The new file doesn't carry EXIF data such as camera model or GPS location." },
    ],
  }),
  pair({
    slug: "webp-to-jpg",
    from: "WebP",
    to: "JPG",
    why: "Use it when an app, printer or website won't accept WebP files.",
    tags: ["webp to jpg", "webp to jpeg", "convert webp to jpg", "open webp"],
    faqs: [
      { q: "Why can't I open a WebP file?", a: "Some older apps and websites don't support WebP. JPG opens almost everywhere." },
      { q: "What about animated WebP?", a: "Only the first frame is converted." },
    ],
  }),
  pair({
    slug: "webp-to-png",
    from: "WebP",
    to: "PNG",
    why: "PNG keeps transparency and opens in every image editor.",
    tags: ["webp to png", "convert webp to png"],
    faqs: [
      { q: "Is transparency kept?", a: "Yes, transparent areas stay transparent in the PNG." },
      { q: "Why is the PNG so much bigger?", a: "PNG stores every pixel exactly, while WebP compresses. For photos, WebP to JPG gives a smaller file." },
    ],
  }),
  pair({
    slug: "avif-to-jpg",
    from: "AVIF",
    to: "JPG",
    why: "Handy when a newer AVIF photo won't open in older apps.",
    tags: ["avif to jpg", "avif to jpeg", "convert avif", "open avif"],
    faqs: [
      { q: "My browser says it can't open the file. Why?", a: "Reading AVIF needs a recent browser: Chrome or Edge 85+, Firefox 93+ or Safari 16.4+. Update the browser and try again." },
      { q: "Is HDR kept?", a: "No. The image is converted to standard 8-bit colour, which JPG uses." },
    ],
  }),
  pair({
    slug: "avif-to-png",
    from: "AVIF",
    to: "PNG",
    why: "PNG keeps any transparency and opens in every editor.",
    tags: ["avif to png", "convert avif to png"],
    faqs: [
      { q: "Is transparency kept?", a: "Yes." },
      { q: "Which browsers can read AVIF?", a: "Chrome and Edge 85+, Firefox 93+ and Safari 16.4+." },
    ],
  }),
  pair({
    slug: "gif-to-png",
    from: "GIF",
    to: "PNG",
    why: "Static GIFs become PNGs with the same pixels; animated GIFs give their first frame.",
    tags: ["gif to png", "convert gif to png", "gif frame to png"],
    faqs: [
      { q: "What happens to an animated GIF?", a: "Only the first frame is saved as a PNG." },
      { q: "Is transparency kept?", a: "Yes, the transparent colour in the GIF stays transparent." },
    ],
  }),
  pair({
    slug: "bmp-to-png",
    from: "BMP",
    to: "PNG",
    why: "PNG is lossless like BMP but usually many times smaller.",
    tags: ["bmp to png", "convert bmp", "bitmap to png"],
    faqs: [
      { q: "Will it lose quality?", a: "No. PNG is lossless, so every pixel stays the same; only the file gets smaller." },
      { q: "Can it open every BMP?", a: "Common 24-bit and 32-bit BMPs open in all browsers. Rare compressed variants may not." },
    ],
  }),
];

/* -------------------------------------- effects -------------------------------------- */

interface Fx {
  slug: string;
  title: string;
  desc: string;
  heroDesc: string;
  icon: string;
  tags: string[];
  faqs: { q: string; a: string }[];
  related?: string[];
}

const fx = (f: Fx): KitToolDef => ({ ...f, related: f.related ?? ["image-effects", "image-filters", "image-compressor", "image-resizer"], privacy: IMG });

const effectDefs: KitToolDef[] = [
  {
    slug: "image-effects",
    title: "Image Effects",
    desc: "19 photo effects: duotone, halftone, sketch, blur, grain and more, stackable.",
    heroDesc:
      "Apply effects such as duotone, halftone, pencil sketch, blur, film grain and vignette to a photo with a live preview. Stack several, reorder them, and download the result at full size.",
    icon: "auto_fix_high",
    tags: ["photo effects", "image effects online", "picture effects", "apply effect to image", "photo filter effects"],
    related: ["image-filters", "duotone-generator", "halftone-generator", "photo-to-sketch"],
    privacy: IMG,
    popularity: 65,
    faqs: [
      { q: "Can I combine effects?", a: "Yes. Add as many as you like; they run from top to bottom, and you can reorder or remove each one." },
      { q: "Is the download the same size as my photo?", a: "Yes. The preview is a smaller copy for speed, and the download is made from the full-size image (very large images over 36 megapixels are scaled down first)." },
    ],
  },
  fx({
    slug: "grayscale-image",
    title: "Grayscale Image",
    desc: "Turn a photo black and white using perceived brightness.",
    heroDesc: "Convert a colour photo to black and white, weighting each colour by how bright it looks to the eye. A strength slider lets you keep a little colour.",
    icon: "filter_b_and_w",
    tags: ["grayscale image", "black and white photo", "remove color from image", "greyscale converter"],
    faqs: [
      { q: "How is this different from just removing colour?", a: "Greens look brighter to the eye than blues, so a plain average turns blue skies too light. This uses the Rec. 709 weights, which match how bright colours really appear." },
      { q: "Can I make pure black and white with no greys?", a: "Use the Black & White Threshold tool." },
    ],
    related: ["threshold-image", "sepia-filter", "image-filters", "image-effects"],
  }),
  fx({
    slug: "sepia-filter",
    title: "Sepia Filter",
    desc: "Give a photo warm brown, old-photograph tones.",
    heroDesc: "Turn a photo into warm brown sepia tones like an old print. Adjust the strength to keep some of the original colour.",
    icon: "photo_filter",
    tags: ["sepia filter", "sepia photo", "vintage photo effect", "old photo effect"],
    faqs: [
      { q: "Can I add more of a vintage look?", a: "Add a Vignette and Film Grain on top in the same editor, or try the Vintage look in Image Filters." },
      { q: "Does it change the image size?", a: "No, only the colours change." },
    ],
    related: ["image-filters", "grayscale-image", "film-grain", "vignette-effect"],
  }),
  fx({
    slug: "invert-image",
    title: "Invert Colors",
    desc: "Make the negative of an image.",
    heroDesc: "Flip every colour to its opposite, so black becomes white and blue becomes orange. Transparency is kept.",
    icon: "invert_colors",
    tags: ["invert image", "invert colors", "negative image", "photo negative"],
    faqs: [
      { q: "Can I turn a scanned film negative into a photo?", a: "Inverting gets you close, but colour negatives also have an orange mask, so colours will look off. Black-and-white negatives invert well." },
      { q: "Is transparency changed?", a: "No, only the colours are inverted." },
    ],
  }),
  fx({
    slug: "threshold-image",
    title: "Black & White Threshold",
    desc: "Pure black and white with an adjustable cutoff, with optional dithering.",
    heroDesc: "Turn every pixel pure black or pure white at a brightness cutoff you set. Dithering keeps the impression of shading with dots, and you can swap black and white for any two colours.",
    icon: "contrast",
    tags: ["threshold image", "black and white converter", "1-bit image", "dither image", "bitmap converter"],
    faqs: [
      { q: "What is dithering?", a: "Instead of a hard cut, it spreads the rounding error into nearby pixels, so grey areas become patterns of dots. Good for photos; turn it off for text and line art." },
      { q: "What's it useful for?", a: "Cleaning up scans of text or drawings, preparing images for laser engraving, stamps or e-ink screens, and a bold graphic look." },
    ],
    related: ["signature-extractor", "grayscale-image", "posterize-image", "image-effects"],
  }),
  fx({
    slug: "posterize-image",
    title: "Posterize Image",
    desc: "Reduce a photo to a few colour levels for a flat poster look.",
    heroDesc: "Cut each colour channel down to a few levels, giving flat bands of colour like a screen-printed poster. Fewer levels give a bolder look.",
    icon: "gradient",
    tags: ["posterize image", "posterize effect", "reduce colors", "poster effect"],
    faqs: [
      { q: "How many levels should I use?", a: "3–5 gives a strong poster look; 6–8 keeps more detail with visible banding." },
      { q: "Is it the same as reducing to a palette?", a: "Not quite. Each channel (red, green, blue) is rounded separately, so 4 levels can give up to 64 colours." },
    ],
  }),
  fx({
    slug: "solarize-image",
    title: "Solarize Effect",
    desc: "Partly inverted, surreal tones like an overexposed print.",
    heroDesc: "Invert the parts of the image brighter than a threshold, the darkroom effect Man Ray made famous. Lower thresholds invert more of the picture.",
    icon: "wb_sunny",
    tags: ["solarize", "solarize effect", "sabattier effect", "surreal photo effect"],
    faqs: [
      { q: "Where does the name come from?", a: "Film exposed to extreme light partly reverses its tones; photographers later reproduced it on purpose in the darkroom." },
      { q: "Can I combine it with other effects?", a: "Yes. Duotone after solarize gives a striking two-colour look." },
    ],
  }),
  fx({
    slug: "gamma-correction",
    title: "Gamma Correction",
    desc: "Brighten or darken the midtones without clipping black or white.",
    heroDesc: "Lift or lower the midtones of a photo while pure black and white stay as they are. It rescues underexposed shots without washing out the highlights.",
    icon: "exposure",
    tags: ["gamma correction", "brighten image", "midtones", "fix dark photo"],
    faqs: [
      { q: "How is gamma different from brightness?", a: "Brightness shifts every pixel and can clip highlights to white. Gamma bends the curve, so shadows and midtones change most while black and white stay put." },
      { q: "What value should I use?", a: "1.2–1.6 brightens a dark photo; 0.7–0.9 adds depth to a washed-out one." },
    ],
  }),
  fx({
    slug: "hue-shift",
    title: "Hue Shift",
    desc: "Rotate every colour around the colour wheel.",
    heroDesc: "Move every colour around the colour wheel by the same angle, turning blue into purple or red into green. Saturation can be raised or lowered at the same time.",
    icon: "palette",
    tags: ["hue shift", "change hue", "recolor image", "hue rotation"],
    faqs: [
      { q: "Why don't greys change?", a: "Greys, black and white have no hue, so rotating the hue leaves them alone." },
      { q: "Can I recolour only one object?", a: "No, every colour shifts together. For a single object, edit the image in a photo editor with selections." },
    ],
  }),
  fx({
    slug: "colorize-image",
    title: "Colorize Image",
    desc: "Tint a whole image with one colour.",
    heroDesc: "Give a photo a single-colour tint, keeping its light and shadow. Great for matching photos to brand colours or making consistent backgrounds.",
    icon: "format_color_fill",
    tags: ["colorize image", "tint image", "color overlay", "monochrome color photo"],
    faqs: [
      { q: "How is this different from Duotone?", a: "Colorize uses one colour at different brightnesses. Duotone maps shadows and highlights to two separate colours." },
      { q: "Does it bring colour back to old black-and-white photos?", a: "No, it tints the whole picture with one colour; it doesn't guess real colours." },
    ],
    related: ["duotone-generator", "hue-shift", "image-effects", "image-filters"],
  }),
  fx({
    slug: "duotone-generator",
    title: "Duotone Effect",
    desc: "Map shadows and highlights to two colours.",
    heroDesc: "Turn a photo into two colours, one for the shadows and one for the highlights, the look made popular by Spotify's posters. Pick any colours and add contrast for punch.",
    icon: "invert_colors",
    tags: ["duotone", "duotone effect", "duotone generator", "two color photo"],
    faqs: [
      { q: "Which colours work well?", a: "A dark, saturated shadow colour with a light, bright highlight colour: navy and yellow, purple and pink, or teal and orange." },
      { q: "Can I get CSS for it?", a: "No. It changes the pixels, so the downloaded image looks the same everywhere." },
    ],
    related: ["colorize-image", "image-effects", "halftone-generator", "image-filters"],
  }),
  fx({
    slug: "blur-image",
    title: "Blur Image",
    desc: "Soft Gaussian blur over a whole image, for backgrounds.",
    heroDesc: "Blur a whole image smoothly, which works well for website backgrounds, wallpapers behind text and soft-focus looks. To hide only faces or numbers, use Blur & Redact.",
    icon: "blur_on",
    tags: ["blur image", "blur photo", "gaussian blur", "blurred background"],
    faqs: [
      { q: "Can I blur just part of the image?", a: "Use Blur & Redact to blur or pixelate selected areas such as faces, names or plates." },
      { q: "Is blurring safe for hiding text?", a: "Not always: light blur can sometimes be reversed. For private information, cover it with a solid box in Blur & Redact." },
    ],
    related: ["image-redact", "vignette-effect", "image-effects", "background-generator"],
  }),
  fx({
    slug: "sharpen-image",
    title: "Sharpen Image",
    desc: "Crisper detail with an unsharp mask.",
    heroDesc: "Make soft photos look crisper by boosting contrast along edges with an unsharp mask. Small radii bring out fine detail; larger ones add punch.",
    icon: "deblur",
    tags: ["sharpen image", "sharpen photo", "unsharp mask", "make photo clearer"],
    faqs: [
      { q: "Can it fix a blurry, out-of-focus photo?", a: "It makes slightly soft photos look crisper, but it can't recover detail that was never captured." },
      { q: "Why do I see bright outlines?", a: "That's over-sharpening. Lower the amount or the radius." },
    ],
  }),
  fx({
    slug: "edge-detection",
    title: "Edge Detection",
    desc: "Outline the edges of an image with a Sobel filter.",
    heroDesc: "Find the edges in an image and draw them as lines, dark on white like a drawing or light on black. Useful for tracing, colouring pages and computer vision demos.",
    icon: "border_style",
    tags: ["edge detection", "sobel filter", "outline image", "image to line art"],
    faqs: [
      { q: "How does it work?", a: "The Sobel filter measures how quickly brightness changes in each direction; big changes are edges." },
      { q: "How do I get cleaner lines?", a: "Raise the strength, then add a Black & White Threshold after it in Image Effects." },
    ],
    related: ["photo-to-sketch", "threshold-image", "emboss-image", "image-effects"],
  }),
  fx({
    slug: "emboss-image",
    title: "Emboss Effect",
    desc: "A raised, stamped-relief look.",
    heroDesc: "Make an image look pressed into metal or paper, with highlights and shadows along its edges. Keep the colours for a softer, textured look.",
    icon: "layers",
    tags: ["emboss image", "emboss effect", "relief effect", "stamp effect"],
    faqs: [
      { q: "Why is the result mostly grey?", a: "Flat areas have no edges, so they become mid grey. Turn on \"Keep colours\" to keep the original colours underneath." },
      { q: "What images work best?", a: "Ones with clear shapes and edges, such as logos, text, coins or architecture." },
    ],
  }),
  fx({
    slug: "film-grain",
    title: "Film Grain",
    desc: "Add analog film grain and noise.",
    heroDesc: "Add the fine grain of analog film, strongest in the midtones like real film. Choose the amount, grain size and whether it's coloured or monochrome.",
    icon: "grain",
    tags: ["film grain", "add noise to image", "grain effect", "analog photo effect"],
    faqs: [
      { q: "Is the grain random each time?", a: "It's generated from a fixed seed, so the preview matches the download exactly." },
      { q: "Can grain hide banding?", a: "Yes. A little grain (5–10%) breaks up visible bands in smooth gradients." },
    ],
  }),
  fx({
    slug: "vignette-effect",
    title: "Vignette Effect",
    desc: "Darken the edges to draw attention to the centre.",
    heroDesc: "Fade the edges of a photo to black, or any colour, so the eye goes to the middle. Set how strong it is and how big the clear centre stays.",
    icon: "vignette",
    tags: ["vignette", "vignette effect", "darken edges", "photo vignette"],
    faqs: [
      { q: "Can I make a white vignette?", a: "Yes. Choose white as the colour for a soft, dreamy edge." },
      { q: "Does it follow the photo's shape?", a: "Yes, the fade is oval for wide or tall photos, so it reaches all edges evenly." },
    ],
  }),
  fx({
    slug: "halftone-generator",
    title: "Halftone Generator",
    desc: "Comic-style printed dot screens.",
    heroDesc: "Turn an image into a grid of dots that grow in dark areas and shrink in light ones, like newspaper and comic printing. Set the dot spacing, the screen angle and the ink and paper colours.",
    icon: "blur_circular",
    tags: ["halftone", "halftone generator", "halftone effect", "comic dots", "pop art dots"],
    faqs: [
      { q: "Why is the screen angled at 45°?", a: "Printers angle dot screens because diagonal patterns are the least noticeable to the eye. Use 0° for a graphic grid look." },
      { q: "Can the dots keep the photo's colours?", a: "Yes, turn on \"Coloured dots\"." },
    ],
    related: ["pixel-art-maker", "duotone-generator", "posterize-image", "image-effects"],
  }),
  fx({
    slug: "pixel-art-maker",
    title: "Pixelate Image",
    desc: "A blocky pixel-art look for the whole image.",
    heroDesc: "Turn a whole picture into big square pixels for a retro game look. Limit the colours for an even more 8-bit style.",
    icon: "grid_on",
    tags: ["pixelate image", "pixel art maker", "8-bit image", "retro pixel effect"],
    faqs: [
      { q: "Can I pixelate only a face or a number plate?", a: "Use Blur & Redact, which pixelates selected areas." },
      { q: "How do I get crisp pixels when I make it bigger?", a: "Download at full size; the blocks stay sharp because each one is a solid colour." },
    ],
    related: ["image-redact", "halftone-generator", "posterize-image", "image-effects"],
  }),
  fx({
    slug: "photo-to-sketch",
    title: "Photo to Pencil Sketch",
    desc: "Turn a photo into a pencil drawing.",
    heroDesc: "Make a pencil-drawing version of a photo using the classic colour-dodge method. Adjust the line width and how dark the pencil is.",
    icon: "draw",
    tags: ["photo to sketch", "pencil sketch", "image to drawing", "sketch effect"],
    faqs: [
      { q: "Which photos work best?", a: "Portraits and buildings with clear edges and good lighting. Very dark or flat photos give faint sketches; brighten them with Gamma Correction first." },
      { q: "Can I get a coloured sketch?", a: "Add Colorize after the sketch in Image Effects for a tinted pencil look." },
    ],
    related: ["edge-detection", "image-effects", "threshold-image", "image-filters"],
  }),
  {
    slug: "image-filters",
    title: "Image Filters",
    desc: "One-click film looks like Noir, Warm, Matte and Vintage.",
    heroDesc:
      "Pick a look such as Noir, Matte, Golden hour or Teal & orange, previewed on your own photo, and set how strong it is. Download the result at full size.",
    icon: "photo_filter",
    tags: ["photo filters", "image filters online", "instagram filters", "film look", "photo look presets"],
    related: ["image-effects", "sepia-filter", "vignette-effect", "film-grain"],
    privacy: IMG,
    popularity: 62,
    faqs: [
      { q: "Can I adjust a filter?", a: "Use the strength slider to blend it with your original. For finer control, build your own look in Image Effects." },
      { q: "Are these the same as Instagram's filters?", a: "No, they're our own looks in similar styles." },
    ],
  },
];


/* -------------------------------------- geometry -------------------------------------- */

const geometryDefs: KitToolDef[] = [
  {
    slug: "image-crop",
    title: "Image Cropper",
    desc: "Crop an image to any size or aspect ratio by dragging a box.",
    heroDesc: "Drag a crop box over your image, lock it to a ratio such as 1:1, 4:5 or 16:9, or type exact pixel values. The crop is saved at full resolution as PNG, JPG or WebP.",
    icon: "crop",
    tags: ["crop image", "image cropper", "crop photo online", "crop to square", "aspect ratio crop"],
    related: ["image-transform", "image-resizer", "image-rotate", "social-image-resizer"],
    privacy: IMG,
    popularity: 68,
    faqs: [
      { q: "Does cropping reduce quality?", a: "No. The pixels you keep are copied exactly; only the edges are removed. Saving as JPG re-compresses the result, so choose PNG to keep it exact." },
      { q: "Can I crop many images to the same ratio?", a: "Yes, with Rotate, Flip & Crop (Batch), which crops every image to a ratio from the centre or an edge." },
    ],
  },
  {
    slug: "image-transform",
    title: "Rotate, Flip & Crop (Batch)",
    desc: "Rotate, flip and crop or pad one image or hundreds to the same ratio.",
    heroDesc: "Apply the same rotation, flip and aspect ratio to a whole set of images, cropping from the centre or an edge, or adding borders instead. Preview the first image, then download everything as a ZIP.",
    icon: "transform",
    tags: ["batch crop", "batch rotate images", "crop images to square", "flip images", "bulk image crop"],
    related: ["image-crop", "image-rotate", "batch-images", "image-convert"],
    privacy: IMG,
    faqs: [
      { q: "What's the difference between cropping and adding borders?", a: "Cropping cuts the image to the new shape and loses the edges. Adding borders keeps the whole image and fills the extra space with a colour, like Instagram's letterboxing." },
      { q: "My phone photos come out sideways elsewhere. Will this fix them?", a: "Yes. Each photo is first turned upright using the camera's orientation tag, then your settings are applied, so the saved files display the right way everywhere." },
    ],
  },
  {
    slug: "image-rotate",
    title: "Image Rotator",
    desc: "Rotate by any angle, flip, and straighten tilted photos.",
    heroDesc: "Turn an image 90° at a time or by any angle, mirror it horizontally or vertically, and straighten a tilted horizon with a grid to line it up. Keep the whole picture with new corners, or crop them off.",
    icon: "rotate_right",
    tags: ["rotate image", "flip image", "mirror image", "straighten photo", "rotate photo online"],
    related: ["image-transform", "image-crop", "image-resizer", "image-border"],
    privacy: IMG,
    popularity: 60,
    faqs: [
      { q: "How do I straighten a crooked photo?", a: "Move the angle slider a few degrees until the horizon lines up with the grid, then choose \"Straighten and crop the corners off\" so no empty corners remain." },
      { q: "Is rotating by 90° lossless?", a: "The pixels are moved exactly. Saving as PNG keeps them identical; JPG recompresses slightly." },
      { q: "How do I rotate many images at once?", a: "Use Rotate, Flip & Crop (Batch)." },
    ],
  },
  {
    slug: "rounded-corners",
    title: "Rounded Corners",
    desc: "Round the corners of any image, with transparent corners.",
    heroDesc: "Give any image rounded corners in pixels or as a percentage, up to a pill or circle shape. The corners are transparent in PNG or WebP, or filled with a colour you choose.",
    icon: "rounded_corner",
    tags: ["rounded corners", "round image corners", "rounded image", "image corner radius"],
    related: ["image-border", "profile-picture-maker", "image-crop", "screenshot-studio"],
    privacy: IMG,
    faqs: [
      { q: "Why are my corners white instead of transparent?", a: "JPG can't store transparency. Save as PNG or WebP to keep the corners see-through." },
      { q: "How do I make a circle?", a: "Choose Percent and set 100% on a square image. For profile pictures with zoom and a ring, use the Profile Picture Maker." },
    ],
  },
  {
    slug: "image-border",
    title: "Add Border & Frame",
    desc: "Borders, a mat, rounded corners, shadows and a background around photos.",
    heroDesc: "Frame a photo with a border, a mat, rounded corners and a soft drop shadow on a background colour. Start from a style such as an instant photo or gallery mat, then adjust every size and colour.",
    icon: "border_outer",
    tags: ["add border to image", "photo frame", "image border", "add shadow to image", "picture frame online"],
    related: ["rounded-corners", "screenshot-studio", "add-caption", "image-crop"],
    privacy: IMG,
    faqs: [
      { q: "Why is my shadow cut off?", a: "The shadow needs room around the photo. Increase \"Space around\" until it fits." },
      { q: "Can the background be transparent?", a: "Yes. Turn off the background colour and save as PNG; the shadow stays semi-transparent." },
    ],
  },
  {
    slug: "image-split",
    title: "Image Splitter",
    desc: "Cut an image into a grid of tiles, for carousels and profile grids.",
    heroDesc: "Cut a picture into equal tiles, such as three slides for a swipeable carousel or a 3 × 3 profile grid. The tiles are numbered in upload order and downloaded as a ZIP.",
    icon: "grid_view",
    tags: ["split image", "image splitter", "instagram grid maker", "cut image into pieces", "carousel splitter"],
    related: ["image-combine", "image-crop", "social-image-resizer", "instagram-post-image"],
    privacy: IMG,
    faqs: [
      { q: "What if the image doesn't divide evenly?", a: "The leftover pixels go to the first tiles, so nothing is lost; tiles may differ by one pixel." },
      { q: "How do I make a seamless carousel?", a: "Make a wide image (3 × 1080 = 3240 px wide for three square slides), split it 1 × 3, and post the tiles in order." },
    ],
  },
  {
    slug: "image-combine",
    title: "Image Combiner",
    desc: "Join images side by side, stacked or in a grid.",
    heroDesc: "Put two or more images next to each other, stack screenshots into one long image, or lay them out in a grid. Match their heights or widths, add gaps and a background, and download one picture.",
    icon: "view_column",
    tags: ["combine images", "merge photos", "stitch screenshots", "images side by side", "join images vertically"],
    related: ["contact-sheet", "image-split", "screenshot-studio", "image-compare"],
    privacy: IMG,
    popularity: 58,
    faqs: [
      { q: "How do I stitch screenshots into one long image?", a: "Choose \"Stacked\", turn on \"same width\", set the gap to 0 and put them in order with the arrows." },
      { q: "Is there a size limit?", a: "Browsers can't make images much larger than about 50 megapixels. Bigger results are scaled down to fit, and the page tells you when that happens." },
    ],
  },
  {
    slug: "contact-sheet",
    title: "Contact Sheet Maker",
    desc: "Lay out many images in a captioned grid.",
    heroDesc: "Arrange a set of photos as thumbnails in a grid with their file names underneath, like a photographer's contact sheet. Add a title, choose the columns and thumbnail shape, and save one image.",
    icon: "photo_library",
    tags: ["contact sheet", "photo grid", "thumbnail sheet", "image catalogue", "proof sheet"],
    related: ["image-combine", "batch-images", "batch-rename", "image-viewer"],
    privacy: IMG,
    faqs: [
      { q: "What is a contact sheet for?", a: "Reviewing or sharing a set of photos at a glance: choosing shots, sending proofs to a client, or cataloguing a folder." },
      { q: "Are images cropped to fit?", a: "No. Each image is fitted inside its cell with its own shape, so nothing is cut off." },
    ],
  },
  {
    slug: "sprite-sheet-generator",
    title: "Sprite Sheet Generator",
    desc: "Pack icons or frames into one PNG with CSS and JSON.",
    heroDesc: "Combine many icons or animation frames into one sprite sheet, packed tightly or in a grid. You get the PNG plus ready-to-use CSS classes and JSON frame data for game engines such as Phaser and PixiJS.",
    icon: "apps",
    tags: ["sprite sheet generator", "css sprites", "texture atlas", "sprite packer", "icon sprite"],
    related: ["image-combine", "favicon-generator", "svg-to-png", "image-to-data-uri"],
    privacy: IMG,
    faqs: [
      { q: "How do I use the CSS?", a: "Put the PNG next to the CSS file and add two classes to an element, for example class=\"icon icon-home\". Class names come from the file names." },
      { q: "Which layout should I pick?", a: "Packed gives the smallest sheet for icons. Grid keeps frames the same size in rows, which animation tools expect." },
      { q: "What are @2x images?", a: "Images drawn at double size for sharp high-density screens. Turn the option on and the CSS shows them at half size." },
    ],
  },
];

/* --------------------------------- text and covering --------------------------------- */

const textDefs: KitToolDef[] = [
  {
    slug: "add-text-to-image",
    title: "Add Text to Image",
    desc: "Place text on a photo with font, outline, shadow and position.",
    heroDesc: "Write on a photo with as many text boxes as you need, then drag them into place. Choose the font, size, colour, outline, shadow and a background box, and save at full resolution.",
    icon: "title",
    tags: ["add text to image", "text on photo", "write on picture", "image text editor", "put words on photo"],
    related: ["meme-generator", "add-caption", "image-watermark", "social-image-maker"],
    privacy: IMG,
    popularity: 66,
    faqs: [
      { q: "Will the text look the same on the full-size image?", a: "Yes. Sizes are set as a percentage of the image width, so the download matches the preview exactly." },
      { q: "Which fonts can I use?", a: "Four bundled fonts: a clean sans, a rounded sans, a serif and a monospace, each in regular and bold. They're built in, so nothing is loaded from other sites." },
    ],
  },
  {
    slug: "add-caption",
    title: "Add Caption to Image",
    desc: "A clean caption bar above or below an image.",
    heroDesc: "Add a caption in a solid bar under or over your picture, or across its bottom edge. Long captions wrap onto several lines automatically.",
    icon: "subtitles",
    tags: ["add caption to image", "caption photo", "image caption bar", "text under picture"],
    related: ["add-text-to-image", "meme-generator", "image-border", "contact-sheet"],
    privacy: IMG,
    faqs: [
      { q: "Does the caption cover part of my photo?", a: "Not with the bar above or below: the image is made taller and the whole photo stays visible. \"Across the bottom\" lays a semi-transparent band over the photo." },
      { q: "Can I use it for memes?", a: "Yes, but the Meme Generator also has the classic outlined top and bottom text." },
    ],
  },
  {
    slug: "meme-generator",
    title: "Meme Generator",
    desc: "Classic top and bottom meme text on any picture.",
    heroDesc: "Put bold white capitals with a black outline at the top and bottom of any picture, or use the modern style with a white caption bar above. Download it as a JPG ready to share.",
    icon: "sentiment_very_satisfied",
    tags: ["meme generator", "make a meme", "meme maker", "caption meme", "top bottom text"],
    related: ["add-text-to-image", "add-caption", "image-crop", "gif-maker"],
    privacy: IMG,
    popularity: 64,
    faqs: [
      { q: "Is there a watermark?", a: "No. The meme is made on your device and downloaded without any branding." },
      { q: "Are there meme templates?", a: "No, use your own picture. That also avoids copyright problems with well-known templates." },
    ],
  },
  {
    slug: "image-watermark",
    title: "Image Watermark",
    desc: "Stamp text or a logo on one or many images.",
    heroDesc: "Add your name, website or logo to a batch of photos in one go, in a corner or repeated across the whole image. Set the size, opacity and position, then download them all as a ZIP.",
    icon: "branding_watermark",
    tags: ["watermark images", "add watermark", "batch watermark", "logo on photos", "copyright watermark"],
    related: ["batch-images", "add-text-to-image", "image-redact", "exif-stripper"],
    privacy: local("Your images are watermarked"),
    popularity: 61,
    faqs: [
      { q: "Does a watermark stop people copying my photos?", a: "It discourages it and keeps your name attached. A small corner mark can be cropped off; a repeated mark across the image is much harder to remove." },
      { q: "Will the watermark be the same size on every image?", a: "Its size is a percentage of each image's width, so it looks the same on large and small photos." },
    ],
  },
  {
    slug: "image-redact",
    title: "Blur & Redact",
    desc: "Hide faces, names and numbers before sharing a picture.",
    heroDesc: "Draw boxes over faces, names, number plates or account numbers and hide them with a solid box, pixels or blur. The saved file is a freshly drawn image with no hidden layers or metadata.",
    icon: "hide_image",
    tags: ["redact image", "blur faces", "pixelate image", "censor image", "hide information in screenshot"],
    related: ["exif-stripper", "blur-image", "pixel-art-maker", "image-crop"],
    privacy: IMG,
    popularity: 60,
    faqs: [
      { q: "Which method is safest?", a: "A solid box. Light blur and large-but-sparse pixels on text can sometimes be reversed or guessed, so use them for faces and backgrounds, and solid boxes for passwords and numbers." },
      { q: "Is the original still hidden inside the file?", a: "No. The download is a freshly drawn image, so it contains only what you see, with no layers or metadata." },
      { q: "Can I pixelate just part of an image?", a: "Yes, choose Pixelate and draw a box over that part." },
    ],
  },
];

/* ------------------------------------- screenshots ------------------------------------- */

interface Shot {
  slug: string;
  title: string;
  desc: string;
  heroDesc: string;
  icon: string;
  tags: string[];
  faqs: { q: string; a: string }[];
}
const shot = (d: Shot): KitToolDef => ({ ...d, related: ["screenshot-studio", "browser-mockup", "phone-mockup", "image-border"].filter((x) => x !== d.slug).slice(0, 4), privacy: IMG });

const screenshotDefs: KitToolDef[] = [
  {
    slug: "screenshot-studio",
    title: "Screenshot Studio",
    desc: "Frame screenshots with windows, devices, backgrounds, shadows and arrows.",
    heroDesc: "Put a screenshot in a macOS, Windows or browser window, or on a phone or laptop, over a gradient background with a soft shadow. Draw boxes and arrows to point things out, then download a polished image.",
    icon: "screenshot_monitor",
    tags: ["screenshot beautifier", "screenshot frame", "screenshot background", "pretty screenshots", "annotate screenshot"],
    related: ["browser-mockup", "phone-mockup", "code-to-image", "image-border"],
    privacy: IMG,
    popularity: 63,
    faqs: [
      { q: "Is the screenshot reduced in quality?", a: "No. It's drawn at its full resolution inside the frame, so text stays sharp. The frame and background are added around it." },
      { q: "Can I add arrows and highlights?", a: "Yes. Turn on Annotate, pick boxes or arrows, and drag on the screenshot. Undo removes the last one." },
    ],
  },
  shot({
    slug: "browser-mockup",
    title: "Browser Mockup",
    desc: "Put a screenshot in a browser window with a tab and address bar.",
    heroDesc: "Show a website screenshot inside a clean browser window with a tab title and address bar you can edit. Add a gradient background and shadow for slides, docs and social posts.",
    icon: "web",
    tags: ["browser mockup", "website screenshot frame", "browser frame", "browser window mockup"],
    faqs: [
      { q: "Can I change the address shown?", a: "Yes, type any address and tab title; they're drawn onto the image." },
      { q: "What size should my screenshot be?", a: "Any size works. A full-width capture of 1280–1920 px gives a crisp result." },
    ],
  }),
  shot({
    slug: "macos-window-frame",
    title: "macOS Window Frame",
    desc: "A screenshot in a macOS-style window with traffic lights.",
    heroDesc: "Wrap a screenshot in a macOS-style window with the red, yellow and green buttons and an optional title. Choose a light or dark title bar and a background behind it.",
    icon: "desktop_mac",
    tags: ["mac window frame", "macos screenshot", "traffic lights frame", "mac window mockup"],
    faqs: [
      { q: "Can I get the dark title bar?", a: "Yes, turn on \"Dark title bar\"." },
      { q: "Can the background be transparent?", a: "Yes. Choose Transparent and save as PNG to place the window on any slide or page." },
    ],
  }),
  shot({
    slug: "windows-window-frame",
    title: "Windows Window Frame",
    desc: "A screenshot in a Windows-style window with a title bar.",
    heroDesc: "Frame a screenshot with a Windows-style title bar showing the minimise, maximise and close buttons. Add a title, pick light or dark, and set the background and shadow.",
    icon: "desktop_windows",
    tags: ["windows frame", "windows screenshot frame", "window mockup", "title bar frame"],
    faqs: [
      { q: "Does it look like a specific version of Windows?", a: "It's a generic modern style with square-ish corners and thin icons, not a copy of any one version." },
      { q: "Can I hide the title?", a: "Yes, leave the title empty." },
    ],
  }),
  shot({
    slug: "phone-mockup",
    title: "Phone Mockup",
    desc: "A screenshot inside a modern phone frame.",
    heroDesc: "Place an app screenshot inside a modern phone frame with rounded corners and slim bezels. It suits app store images, landing pages and pitch decks.",
    icon: "smartphone",
    tags: ["phone mockup", "iphone mockup", "app screenshot frame", "mobile mockup", "device frame"],
    faqs: [
      { q: "What screenshot size works best?", a: "A phone screenshot straight from the device. Any size works; the frame scales with it." },
      { q: "Is it a real iPhone or Android model?", a: "It's a generic modern phone, so it suits both iOS and Android apps without copying any brand's design." },
    ],
  }),
  shot({
    slug: "laptop-mockup",
    title: "Laptop Mockup",
    desc: "A screenshot on a laptop screen.",
    heroDesc: "Show a website or app screenshot on a laptop with a dark bezel and a silver base. Use it for portfolios, landing pages and presentations.",
    icon: "laptop_mac",
    tags: ["laptop mockup", "macbook mockup", "website on laptop", "device mockup", "screen mockup"],
    faqs: [
      { q: "What screenshot shape fits best?", a: "A 16:10 or 16:9 desktop screenshot, such as 1440 × 900 or 1920 × 1080." },
      { q: "Can I change the laptop colour?", a: "Turn on \"Dark finish\" for a space-grey base." },
    ],
  }),
];

/* ------------------------------------- backgrounds ------------------------------------- */

const backgroundDefs: KitToolDef[] = [
  {
    slug: "remove-background",
    title: "Remove Solid Background",
    desc: "Make a plain or white background transparent: logos, products, signatures.",
    heroDesc: "Turn a plain background, such as white behind a logo or a grey studio backdrop, into transparency. It finds the colour automatically, keeps white inside letters, and cleans the edges.",
    icon: "layers_clear",
    tags: ["remove background", "remove white background", "transparent background", "make background transparent", "logo transparent png"],
    related: ["green-screen-remover", "signature-extractor", "rounded-corners", "favicon-generator"],
    privacy: IMG,
    popularity: 72,
    faqs: [
      { q: "Can it remove the background from any photo?", a: "It works on plain, single-colour backgrounds. Busy backgrounds behind people or pets need an AI tool, which would mean uploading your photo or downloading a large model; this tool does neither." },
      { q: "Why is there a light halo around my logo?", a: "JPG compression blends the edge with the background. Turn on \"Clean the background tint\", raise the edge softness a little, or start from a PNG." },
      { q: "Will white parts inside my logo disappear?", a: "Not with \"Only the outside background\", which removes just the background touching the image edges." },
    ],
  },
  {
    slug: "green-screen-remover",
    title: "Green Screen Remover",
    desc: "Chroma-key green or blue backgrounds, with spill suppression.",
    heroDesc: "Remove a green or blue screen from a photo using chroma keying, which ignores light and shadow on the screen. Take the green glow off edges and hair, then keep it transparent or put in a new background.",
    icon: "wallpaper",
    tags: ["green screen remover", "chroma key online", "remove green background", "blue screen", "chroma key photo"],
    related: ["remove-background", "image-combine", "blur-image", "image-crop"],
    privacy: IMG,
    faqs: [
      { q: "Why does my subject have holes?", a: "Something in it is close to the screen colour, such as green clothing. Lower the tolerance, or use a blue screen for green subjects." },
      { q: "What is spill?", a: "Green light bouncing off the screen onto the subject, which gives edges and hair a green tint. The spill slider neutralises it." },
      { q: "Does it work on video?", a: "It works on single images. Export a frame from your video, or use a video editor's chroma key for the whole clip." },
    ],
  },
  {
    slug: "signature-extractor",
    title: "Signature Extractor",
    desc: "Lift a handwritten signature off paper as a transparent PNG.",
    heroDesc: "Photograph or scan your signature on white paper and get it back as a clean transparent PNG, trimmed to fit. Keep the ink colour or change it to black or dark blue for documents.",
    icon: "signature",
    tags: ["signature extractor", "transparent signature", "signature png", "scan signature", "digital signature image"],
    related: ["remove-background", "threshold-image", "invoice-generator", "image-crop"],
    privacy: local("Your signature is processed"),
    faqs: [
      { q: "How do I get the cleanest result?", a: "Sign with a dark pen on plain white paper, photograph it in even daylight without shadows, and fill most of the frame with the signature." },
      { q: "Is this a legally binding e-signature?", a: "No. It's an image of your signature. Legal e-signatures use a signing service that records identity and consent." },
    ],
  },
];

/* ------------------------------------ other ------------------------------------ */

const otherDefs: KitToolDef[] = [
  {
    slug: "gif-maker",
    title: "GIF Maker",
    desc: "Turn photos or frames into an animated GIF, with speed, size and loop settings.",
    heroDesc: "Put images in order and turn them into an animated GIF, previewed as you change the speed, size and loop. Make it boomerang, keep a transparent background, or use fewer colours for a smaller file.",
    icon: "gif_box",
    tags: ["gif maker", "animated gif", "images to gif", "make a gif", "gif creator", "photo to gif"],
    related: ["sprite-sheet-generator", "image-combine", "gif-to-png", "image-resizer"],
    privacy: local("Your GIF is made"),
    popularity: 70,
    faqs: [
      { q: "How do I make the file smaller?", a: "Lower the longest side, use fewer colours per frame, or use fewer frames. Size has the biggest effect: halving it makes the GIF about four times smaller." },
      { q: "Why do the colours look grainy?", a: "A GIF frame can hold only 256 colours, so smooth gradients in photos get banded. Simple graphics and screenshots look best." },
      { q: "Can I turn a video into a GIF?", a: "Not here. Export the frames from your video as images first, then drop them in." },
    ],
  },
  {
    slug: "image-compare",
    title: "Image Compare",
    desc: "Compare two images with a slider, side by side, or with changes highlighted.",
    heroDesc: "Put two versions of an image next to each other and spot what changed. Drag a slider across them, blink between them, or highlight every changed pixel with the share of the image that differs.",
    icon: "compare",
    tags: ["image compare", "compare two images", "image diff", "before and after slider", "spot the difference", "visual diff"],
    related: ["text-diff", "image-compressor", "photo-editor", "image-viewer"],
    privacy: local("Both images are compared"),
    faqs: [
      { q: "Can I compare images of different sizes?", a: "Yes. Image B is stretched to image A's size first, so a resized copy will show small differences everywhere." },
      { q: "Why are there differences everywhere after saving as JPG?", a: "JPG compression changes pixels slightly across the whole image. Raise \"Ignore small changes\" to see only clear edits." },
    ],
  },
  {
    slug: "image-dimensions",
    title: "Image Dimensions Checker",
    desc: "Width, height, aspect ratio, megapixels and print size for many images at once.",
    heroDesc: "Drop any number of images to see each one's size in pixels, aspect ratio, megapixels and how big it prints. Download the table as a CSV for a catalogue or an upload checklist.",
    icon: "straighten",
    tags: ["image dimensions", "image size checker", "aspect ratio", "photo resolution", "print size", "megapixels"],
    related: ["image-resizer", "image-crop", "exif-viewer", "aspect-ratio"],
    privacy: local("Your images are read"),
    faqs: [
      { q: "What DPI should I use for print size?", a: "300 DPI is the usual standard for sharp photo prints; 150 DPI is fine for posters seen from a distance." },
      { q: "Why do the width and height look swapped?", a: "Phone photos are often stored sideways with a note to turn them. This tool shows them the right way up, as photo apps do." },
    ],
  },
  {
    slug: "image-to-ascii",
    title: "Image to ASCII Art",
    desc: "Turn a photo or logo into text art, plain or in colour.",
    heroDesc: "Convert any picture into ASCII art made of letters and symbols. Choose how wide it is and which characters it uses, then copy the text or save a coloured version as a web page.",
    icon: "text_fields",
    tags: ["image to ascii", "ascii art generator", "photo to text art", "ascii art converter", "text art"],
    related: ["photo-to-sketch", "threshold-image", "pixel-art-maker", "ascii-converter"],
    privacy: IMG,
    faqs: [
      { q: "Why does my ASCII art look stretched?", a: "Text characters are taller than they are wide, which the tool allows for. Viewed in a font that isn't monospace, the lines don't line up; paste it into a code block." },
      { q: "Which setting is best for chat apps?", a: "40 to 60 characters per line with the standard characters. Wider art wraps on phones." },
    ],
  },
  {
    slug: "image-viewer",
    title: "Image Viewer",
    desc: "View images up close: zoom, pan, rotate and step through a set with the keyboard.",
    heroDesc: "Open one image or a whole set and look closely: zoom in to the pixel, drag around, rotate and flip, and go full screen. Arrow keys move between images, and it opens SVG, WebP, AVIF and GIF.",
    icon: "photo_library",
    tags: ["image viewer", "online photo viewer", "view image online", "zoom image", "svg viewer", "webp viewer"],
    related: ["image-compare", "image-dimensions", "exif-viewer", "photo-editor"],
    privacy: local("Your images are opened"),
    faqs: [
      { q: "Can it open HEIC or RAW photos?", a: "Only if your browser can. Safari opens HEIC; most other browsers don't open HEIC or camera RAW files." },
      { q: "Does rotating here change my file?", a: "No. Rotating and flipping only change the view. Use Rotate Image to save a turned copy." },
    ],
  },
  {
    slug: "placeholder-image",
    title: "Placeholder Image Generator",
    desc: "Make placeholder images of any size and colour, as PNG, JPG, WebP or SVG.",
    heroDesc: "Create a placeholder image with its size or your own words on it for mockups, layouts and tests. Download it, or copy it as an SVG or data URI so no file is needed.",
    icon: "aspect_ratio",
    tags: ["placeholder image", "dummy image generator", "placeholder generator", "image placeholder", "svg placeholder"],
    related: ["lorem-ipsum-generator", "og-image-maker", "image-resizer", "favicon-generator"],
    privacy: local("Your image is made"),
    faqs: [
      { q: "Which format should I use?", a: "SVG for code and mockups: it's tiny and sharp at any size. PNG when a tool needs a normal image file." },
      { q: "What's the data URI for?", a: "Paste it into an img src or a CSS background to show the placeholder without hosting a file." },
    ],
  },
  {
    slug: "text-favicon",
    title: "Text & Emoji Favicon Generator",
    desc: "Make a favicon from a letter or emoji, with every size and an .ico file.",
    heroDesc: "Design a favicon from a letter, initials or an emoji on a coloured square, circle or nothing at all. Download a ready package with favicon.ico, every PNG size, an Apple touch icon and the tags to paste.",
    icon: "emoji_symbols",
    tags: ["text favicon", "emoji favicon", "letter favicon", "favicon from text", "favicon maker", "initials favicon"],
    related: ["favicon-generator", "app-icon-generator", "placeholder-image", "og-image-maker"],
    privacy: local("Your favicon is made"),
    faqs: [
      { q: "Will the emoji look the same for everyone?", a: "The icon is saved as a picture, so everyone sees the emoji as drawn on your device." },
      { q: "Which files do I really need?", a: "favicon.ico in your site's root covers most browsers. Add the Apple touch icon and the manifest for phones and installed apps." },
      { q: "I have a logo, not text. What should I use?", a: "Use the Favicon Generator, which makes the same package from an image." },
    ],
  },
  {
    slug: "app-icon-generator",
    title: "App Icon Generator",
    desc: "Make every iOS, Android and web app icon size from one image.",
    heroDesc: "Turn one square image into every app icon size: an Xcode AppIcon set, Android mipmaps with adaptive icons, and web app icons including maskable ones. Preview how phones crop it, then download one ZIP.",
    icon: "apps",
    tags: ["app icon generator", "ios app icon", "android app icon", "adaptive icon", "appiconset", "pwa icons", "maskable icon"],
    related: ["favicon-generator", "text-favicon", "rounded-corners", "image-resizer"],
    privacy: local("Your icons are made"),
    faqs: [
      { q: "What size should my image be?", a: "At least 1024 × 1024 pixels and square. Smaller images work but the largest icons will look soft." },
      { q: "Why does my transparent logo get a background?", a: "iOS and Android don't allow transparent app icons, so the background colour fills the space behind your logo." },
      { q: "What is a maskable icon?", a: "A web app icon with extra space around it, so Android can cut it into a circle or rounded shape without clipping your logo." },
    ],
  },
  {
    slug: "photo-editor",
    title: "Photo Editor",
    desc: "Edit a photo in one place: light, colour, filters, crop, rotate and text.",
    heroDesc: "Fix a photo's brightness, contrast and colour, add a filter, then crop, straighten and add text. Hold a button to compare with the original, and save the full-size result.",
    icon: "photo_filter",
    tags: ["photo editor", "online photo editor", "edit photo", "image editor", "free photo editor", "picture editor"],
    related: ["image-filters", "image-crop", "add-text-to-image", "image-effects"],
    privacy: local("Your photo is edited"),
    popularity: 75,
    faqs: [
      { q: "Is the saved photo full size?", a: "Yes. The preview is a smaller copy for speed, and the download applies every edit to the full image." },
      { q: "Does it keep my camera details?", a: "No. The saved file is a new image without EXIF data such as GPS location." },
    ],
  },
];

export const kitImageDefs: KitToolDef[] = [...converterDefs, ...effectDefs, ...geometryDefs, ...textDefs, ...screenshotDefs, ...backgroundDefs, ...otherDefs];
