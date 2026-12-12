/** Kit Design tools: compact definitions, expanded in data/devTools.ts (hub filter "Design & CSS"). */
import type { KitToolDef } from "./defineKitTool";

export const kitDesignDefs: KitToolDef[] = [
  /* ---------------- units & type ---------------- */
  {
    slug: "px-to-rem",
    title: "px to rem Converter",
    desc: "Convert px to rem, em, pt and % (and back) for any root font size.",
    heroDesc:
      "Enter a size in px, rem, em, pt or percent and get it in every other unit. Set the root font size if your site doesn't use the browser's 16 px default, and the parent size when you work with em.",
    icon: "straighten",
    category: "design",
    subject: "Your input",
    tags: ["px to rem", "rem to px", "px to em", "em to px", "rem converter", "css units"],
    related: ["clamp-generator", "type-scale", "spacing-calculator", "viewport-calculator"],
    faqs: [
      { q: "What's the difference between rem and em?", a: "rem is relative to the root (html) font size, so 1rem is the same everywhere on the page. em is relative to the font size of the element's parent, so it compounds when you nest elements." },
      { q: "Why use rem instead of px?", a: "People who raise their browser's default font size get bigger text when your sizes are in rem. Sizes in px stay fixed and ignore that setting." },
      { q: "Does setting html { font-size: 62.5% } help?", a: "It makes 1rem equal 10 px, which is easy to calculate. It also shrinks everything that relies on the default size, so most teams now keep 100% and use a converter instead." },
    ],
  },
  {
    slug: "spacing-calculator",
    title: "Spacing Scale Generator",
    desc: "Build a spacing scale on a 4 or 8 px base and export it as CSS, Tailwind, SCSS or JSON tokens.",
    heroDesc:
      "Pick a base unit and a scale (t-shirt sizes, plain multiples, a geometric ratio or Fibonacci) and get a ready-to-paste set of spacing tokens in rem or px. The bars show how the steps compare.",
    icon: "space_bar",
    category: "design",
    subject: "Your settings",
    tags: ["spacing scale", "spacing system", "design tokens", "8pt grid", "spacing calculator", "css variables"],
    related: ["grid-calculator", "type-scale", "px-to-rem", "clamp-generator"],
    faqs: [
      { q: "4 px or 8 px base?", a: "8 px keeps layouts simple and works well for most interfaces. A 4 px base gives you half steps for tight spots like icon padding and dense tables." },
      { q: "Which scale should I choose?", a: "T-shirt sizes are easy to remember and cover most layouts. Multiples are predictable. A geometric or Fibonacci scale grows faster, so the large gaps between sections stay distinct from the small gaps inside components." },
    ],
  },
  {
    slug: "viewport-calculator",
    title: "Viewport Unit Calculator",
    desc: "Convert vw, vh, vmin and vmax to pixels on any screen, and px back to viewport units.",
    heroDesc:
      "See how many pixels a vw, vh, vmin or vmax value becomes on a phone, a tablet, a laptop or your own screen size, or turn a pixel size into viewport units. The table compares common screens at once.",
    icon: "aspect_ratio",
    category: "design",
    subject: "Your input",
    tags: ["vw to px", "vh to px", "px to vw", "viewport units", "vmin vmax", "dvh"],
    related: ["clamp-generator", "px-to-rem", "grid-calculator", "type-scale"],
    faqs: [
      { q: "What is 1vw?", a: "One percent of the viewport's width. On a 1440 px wide window, 1vw is 14.4 px. vh is the same for height; vmin and vmax use the smaller or larger side." },
      { q: "Why does 100vh scroll on my phone?", a: "Mobile browsers measure vh as if their toolbar were hidden. Use 100svh to fit the screen with the toolbar shown, or 100dvh to follow the toolbar as it slides in and out." },
      { q: "Does vw include the scrollbar?", a: "Yes. On desktop browsers with a visible scrollbar, 100vw is wider than the page's content area, which is why width: 100vw can cause sideways scrolling." },
    ],
  },
  {
    slug: "clamp-generator",
    title: "CSS clamp() Generator",
    desc: "Fluid font sizes and spacing with clamp(), scaling between two viewport widths.",
    heroDesc:
      "Set the smallest and largest size and the screen widths where each applies, and get a CSS clamp() value that grows smoothly in between. Use it for responsive font sizes, padding, gaps or widths; the table shows the size at common screen widths.",
    icon: "unfold_more",
    category: "design",
    subject: "Your settings",
    tags: ["css clamp", "fluid typography", "responsive font size", "clamp calculator", "fluid spacing", "responsive font calculator"],
    related: ["type-scale", "px-to-rem", "viewport-calculator", "spacing-calculator"],
    faqs: [
      { q: "How does clamp() work?", a: "clamp(min, preferred, max) uses the preferred value but never goes below min or above max. The preferred value here mixes rem and vw, so it grows with the screen width and between your two sizes." },
      { q: "Why is there a rem part in the middle value?", a: "A value made only of vw ignores the user's font-size setting and barely changes when they zoom. Adding a rem part keeps text responsive to both." },
      { q: "Can the size shrink as the screen gets wider?", a: "Yes. Enter a smaller largest size than smallest size and the slope turns negative; clamp() still keeps it between the two." },
    ],
  },
  {
    slug: "type-scale",
    title: "Type Scale Generator",
    desc: "A modular type scale from a base size and ratio, with a live preview and CSS tokens.",
    heroDesc:
      "Choose a base font size and a ratio (major third, perfect fourth, golden ratio or your own) to get a consistent set of text sizes from small print to display headings. Preview them with your own text and copy them as CSS, Tailwind, SCSS or JSON.",
    icon: "format_size",
    category: "design",
    subject: "Your settings",
    tags: ["type scale", "modular scale", "typography scale", "font size scale", "heading sizes", "typographic scale"],
    related: ["clamp-generator", "golden-ratio", "px-to-rem", "font-pairing"],
    faqs: [
      { q: "Which ratio should I use?", a: "Smaller ratios (1.125 to 1.2) suit dense interfaces and dashboards, where headings only need to be a little bigger. Larger ratios (1.333 to 1.618) suit marketing pages and articles with big headlines." },
      { q: "What does each step mean?", a: "Each step is the one below it multiplied by the ratio. Step 0 is your base size, step 1 is base × ratio, step 2 is base × ratio², and negative steps go smaller." },
    ],
  },
  {
    slug: "golden-ratio",
    title: "Golden Ratio Calculator",
    desc: "Split any size by φ (1.618) and get the golden sequence for layouts and type.",
    heroDesc:
      "Enter a width, height or font size to split it into golden-ratio parts and to see the sizes above and below it in the golden sequence. It also gives you a two-column layout in the same proportion.",
    icon: "filter_tilt_shift",
    category: "design",
    subject: "Your input",
    tags: ["golden ratio calculator", "phi", "1.618", "golden section", "golden ratio layout", "divine proportion"],
    related: ["type-scale", "grid-calculator", "spacing-calculator", "clamp-generator"],
    faqs: [
      { q: "What is the golden ratio?", a: "About 1.618, written φ. Two parts are in the golden ratio when the whole divided by the larger part equals the larger part divided by the smaller one." },
      { q: "How do I use it in a layout?", a: "Split the page width into a main column of width ÷ φ and a sidebar of the rest. For type, multiply the body size by φ for headings, or use the golden ratio option in the Type Scale Generator." },
    ],
  },
  {
    slug: "grid-calculator",
    title: "8px Grid Calculator",
    desc: "Snap sizes to an 8 px grid (or any grid) and see what changes.",
    heroDesc:
      "Paste the sizes from a design (widths, paddings, line heights) and snap each one to the nearest step of an 8 px grid, or a 4 px or custom one. The table shows how far each moved and its rem value.",
    icon: "grid_4x4",
    category: "design",
    subject: "Your input",
    tags: ["8pt grid", "8px grid", "4px grid", "grid snapping", "spacing grid", "design grid"],
    related: ["spacing-calculator", "px-to-rem", "golden-ratio", "type-scale"],
    faqs: [
      { q: "Why an 8 px grid?", a: "Many screen widths (320, 768, 1024, 1440) divide by 8, and multiples of 8 stay on whole pixels when scaled by 1.5× or 2×. A grid also cuts down on near-identical values like 13, 14 and 15 px." },
      { q: "Should text sizes be on the grid too?", a: "Line heights usually are; font sizes often aren't. A 14 px font with a 24 px line height keeps the text block on the grid." },
    ],
  },
  /* ---------------- colour ---------------- */
  {
    slug: "color-tools",
    title: "Color Picker & Converter",
    desc: "Pick a colour and convert it between HEX, RGB, HSL, HSV, HWB, OKLCH, Lab and CMYK.",
    heroDesc:
      "Pick a colour or paste one in any CSS format and get it in every other format, ready to copy. You also see its closest CSS colour name, its contrast with white and black text, and lighter and darker versions.",
    icon: "colorize",
    category: "design",
    subject: "Your colour",
    tags: ["color picker", "hex to rgb", "rgb to hex", "hsl", "oklch", "color converter", "cmyk"],
    related: ["contrast-checker", "palette-generator", "color-blindness-simulator", "gradient-generator"],
    faqs: [
      { q: "Which colour format should I use in CSS?", a: "HEX and rgb() work everywhere. oklch() is the best choice for building palettes: equal steps in lightness look equal to the eye, and it can describe colours that hex can't. All current browsers support it." },
      { q: "Why is the CMYK value only approximate?", a: "Printed colour depends on the paper, the inks and the colour profile your printer uses. This is the plain formula; for print work, convert with the profile your print shop gives you." },
      { q: "What is HSV, and how is it different from HSL?", a: "Both describe hue and saturation. HSV (also called HSB) uses value, where 100% is the brightest version of the colour; HSL uses lightness, where 100% is always white. Design apps like Figma and Photoshop show HSB." },
    ],
  },
  {
    slug: "contrast-checker",
    title: "Contrast Checker",
    desc: "Check text and background colours against WCAG AA and AAA, with fixes that pass.",
    heroDesc:
      "Enter a text colour and a background colour to get the WCAG contrast ratio and whether it passes AA and AAA for normal text, large text and interface elements. When it fails, you get the nearest colour that passes, with the same hue.",
    icon: "contrast",
    category: "design",
    subject: "Your colours",
    tags: ["contrast checker", "wcag contrast", "color contrast", "accessibility", "aa aaa", "contrast ratio"],
    related: ["color-tools", "palette-generator", "color-blindness-simulator", "type-scale"],
    faqs: [
      { q: "What ratio do I need?", a: "WCAG AA asks for 4.5:1 for normal text and 3:1 for large text (24 px, or 18.66 px bold) and for icons and borders. AAA asks for 7:1 and 4.5:1." },
      { q: "Why does the ratio show 4.49 when other tools say 4.5?", a: "Some tools round the ratio, which can make a failing pair look like it passes. WCAG says the ratio must reach 4.5, so this tool cuts it off at two decimals instead of rounding." },
      { q: "How are the suggested colours chosen?", a: "The tool keeps your text colour's hue and strength in OKLCH and changes only its lightness, darker or lighter, until it reaches the target. It shows the one that changes least." },
    ],
  },
  {
    slug: "palette-generator",
    title: "Color Palette Generator",
    desc: "Harmonies, tints and shades, and full 50–950 colour scales from one colour.",
    heroDesc:
      "Start from one colour and build a palette: a 50–950 scale like Tailwind's, tints and shades, or a harmony (complementary, analogous, triadic and more). Copy the colours as CSS, Tailwind, SCSS or JSON tokens, and see which work with white or black text.",
    icon: "palette",
    category: "design",
    subject: "Your colour",
    tags: ["color palette generator", "color scheme", "tailwind colors", "color scale", "complementary colors", "tints and shades"],
    related: ["color-tools", "contrast-checker", "gradient-generator", "color-blindness-simulator"],
    faqs: [
      { q: "How is the 50–950 scale built?", a: "Your colour goes in the step whose lightness is closest to it. The other steps follow a lightness curve close to Tailwind's, in OKLCH, with the colour's strength easing off towards the very light and very dark ends." },
      { q: "Why do the harmony colours look evenly bright?", a: "The hue is rotated in OKLCH, which keeps lightness and strength as they look to the eye. Rotating in HSL makes yellows look much brighter than blues at the same settings." },
      { q: "How is this different from the Color Palette Extractor?", a: "The extractor pulls the main colours out of a photo you upload. This tool builds new colours around one colour you choose." },
    ],
  },
  {
    slug: "color-blindness-simulator",
    title: "Color Blindness Simulator",
    desc: "See an image or a palette as people with colour vision deficiencies do.",
    heroDesc:
      "Upload a screenshot, chart or photo and compare it side by side with how it looks with deuteranopia, protanopia, tritanopia and five other types. Or paste your palette to find colour pairs that become hard to tell apart.",
    icon: "visibility",
    category: "design",
    subject: "Your image",
    tags: ["color blindness simulator", "colorblind test", "deuteranopia", "protanopia", "accessibility", "cvd simulator"],
    related: ["contrast-checker", "palette-generator", "color-tools", "color-palette-extractor"],
    faqs: [
      { q: "How accurate is the simulation?", a: "It uses the Machado, Oliveira and Fernandes (2009) model, a widely used physiological model. Everyone's colour vision differs, so treat it as a close guide rather than an exact view." },
      { q: "How do I fix colours that clash?", a: "Make the colours differ in lightness, not only in hue, and don't rely on colour alone: add labels, icons, patterns or line styles to charts and status messages." },
    ],
  },
  /* ---------------- CSS effects ---------------- */
  {
    slug: "css-shadow",
    title: "Box Shadow Generator",
    desc: "Layered CSS box-shadows with a live preview, from subtle to floating.",
    heroDesc:
      "Adjust offset, blur, spread, colour and opacity and see the shadow on a live card. Add layers for the soft, natural falloff that a single box-shadow can't give, then copy the CSS.",
    icon: "shadow",
    category: "design",
    subject: "Your settings",
    tags: ["box shadow generator", "css shadow", "layered shadow", "smooth shadow", "drop shadow", "box-shadow"],
    related: ["border-radius", "neumorphism-generator", "glassmorphism-generator", "text-shadow-generator"],
    faqs: [
      { q: "Why use several shadow layers?", a: "Real shadows are dark and sharp near the object and fade out further away. Stacking shadows that double in size each time imitates that, where one large blur looks flat and muddy." },
      { q: "What does negative spread do?", a: "It shrinks the shadow before blurring it, so the shadow tucks under the box and the edges stay clean. Most soft card shadows use a small negative spread." },
    ],
  },
  {
    slug: "border-radius",
    title: "Border Radius Generator",
    desc: "Set each corner's radius and copy the shortest border-radius CSS.",
    heroDesc:
      "Set the radius of each corner in px, % or rem and see the shape on a box of your size. The tool writes the shortest valid border-radius shorthand for you.",
    icon: "rounded_corner",
    category: "design",
    subject: "Your settings",
    tags: ["border radius generator", "css border radius", "rounded corners", "border-radius", "corner radius"],
    related: ["css-blob-generator", "css-shadow", "css-button-generator", "neo-brutalism-generator"],
    faqs: [
      { q: "In what order are the four values?", a: "Clockwise from the top left: top-left, top-right, bottom-right, bottom-left. Two values mean top-left and bottom-right, then top-right and bottom-left." },
      { q: "How do I make a pill or a circle?", a: "Use a radius at least half the box's height (9999px is a common shortcut) for a pill. For a circle, make the box square and use 50%." },
    ],
  },
  {
    slug: "glassmorphism-generator",
    title: "Glassmorphism Generator",
    desc: "Frosted-glass cards with backdrop blur, tint and border, previewed on real backgrounds.",
    heroDesc:
      "Set the blur, tint, transparency and border of a frosted-glass card and preview it over colourful blobs, a gradient or a dark scene. Copy the CSS, including the -webkit- prefix Safari still needs.",
    icon: "blur_on",
    category: "design",
    subject: "Your settings",
    tags: ["glassmorphism", "frosted glass css", "backdrop-filter", "glass effect", "blur card", "glassmorphism generator"],
    related: ["css-shadow", "mesh-gradient-generator", "neumorphism-generator", "gradient-generator"],
    faqs: [
      { q: "Why doesn't the blur show on my page?", a: "backdrop-filter blurs what is behind the element. Over a plain background there is nothing to blur, so put the card over an image, gradient or other content." },
      { q: "Does it work in every browser?", a: "Yes, in current versions of Chrome, Edge, Firefox and Safari. Safari needs the -webkit-backdrop-filter line, which the generated CSS includes." },
    ],
  },
  {
    slug: "neumorphism-generator",
    title: "Neumorphism Generator",
    desc: "Soft UI surfaces (flat, concave, convex or pressed) with matching light and dark shadows.",
    heroDesc:
      "Pick a surface colour and get the pair of light and dark shadows that make an element look raised from or pressed into the page. Choose flat, concave, convex or pressed and adjust distance, blur and intensity.",
    icon: "radio_button_checked",
    category: "design",
    subject: "Your settings",
    tags: ["neumorphism", "soft ui", "neumorphic css", "neumorphism generator", "inset shadow"],
    related: ["css-shadow", "glassmorphism-generator", "neo-brutalism-generator", "contrast-checker"],
    faqs: [
      { q: "Why must the background match the element?", a: "The effect comes from a highlight on one side and a shadow on the other. It only reads as a raised surface when the element and the page are the same colour." },
      { q: "Is neumorphism accessible?", a: "On its own, not very: the edges have low contrast, so buttons and their states are hard to see. Add a clear label or icon, and a visible focus outline." },
    ],
  },
  {
    slug: "neo-brutalism-generator",
    title: "Neo-Brutalism Generator",
    desc: "Thick borders, hard offset shadows and tactile hover and press states.",
    heroDesc:
      "Build the neo-brutalist look: flat bright fills, thick dark borders and solid offset shadows. The generated CSS includes a hover lift and a press state that pushes the element into its shadow.",
    icon: "square",
    category: "design",
    subject: "Your settings",
    tags: ["neo brutalism", "neobrutalism css", "brutalist design", "hard shadow", "offset shadow"],
    related: ["css-button-generator", "css-shadow", "border-radius", "text-shadow-generator"],
    faqs: [
      { q: "What makes a design neo-brutalist?", a: "High-contrast flat colours, thick black outlines, hard shadows with no blur, and simple bold type. It looks deliberately raw, but stays tidy and readable." },
      { q: "How does the press effect work?", a: "On :active the element moves by the shadow's offset while the shadow shrinks to nothing, so it looks pushed flat onto the page." },
    ],
  },
  {
    slug: "css-button-generator",
    title: "CSS Button Generator",
    desc: "Solid, outline, soft, ghost, gradient and neo-brutal buttons with every state.",
    heroDesc:
      "Design a button from one colour and get CSS for its normal, hover, pressed, keyboard focus and disabled states. The text colour is chosen for contrast, and the tool tells you whether it passes WCAG.",
    icon: "smart_button",
    category: "design",
    subject: "Your settings",
    tags: ["css button generator", "button css", "button styles", "hover effect", "css buttons"],
    related: ["neo-brutalism-generator", "contrast-checker", "border-radius", "css-shadow"],
    faqs: [
      { q: "Why is there a focus-visible style?", a: "People who use a keyboard need to see which button is selected. :focus-visible shows the outline for keyboard focus without showing it after every mouse click." },
      { q: "Should I use a <button> or a link?", a: "Use <button> for actions on the page (submit, open, toggle) and <a> for going to another page. The same class styles both." },
    ],
  },
  {
    slug: "text-shadow-generator",
    title: "Text Shadow Generator",
    desc: "Layered text shadows: soft, lifted, 3D, long, retro, neon and outline.",
    heroDesc:
      "Turn a headline into 3D, long-shadow, retro, neon or outlined text with stacked text-shadow layers. Set the colours, depth, blur and angle and preview it with your own words before copying the CSS.",
    icon: "text_format",
    category: "design",
    subject: "Your settings",
    tags: ["text shadow generator", "css text shadow", "3d text css", "neon text", "long shadow", "text outline"],
    related: ["css-shadow", "neo-brutalism-generator", "gradient-generator", "type-scale"],
    faqs: [
      { q: "Will many shadow layers slow my page down?", a: "Not for a headline. Dozens of layers on large blocks of text that animate can, so keep heavy effects to short display text." },
      { q: "Why not use -webkit-text-stroke for outlines?", a: "Stroke draws inward as well as outward, so it thins the letters. The shadow outline draws only outside, though very thick outlines can look slightly bumpy." },
    ],
  },
  {
    slug: "css-blob-generator",
    title: "CSS Blob Generator",
    desc: "Organic blob shapes from pure border-radius, with an optional morph animation.",
    heroDesc:
      "Generate a soft, organic blob shape using only the 8-value border-radius syntax, so it needs no images or SVG. Press New for another shape, fill it with a gradient, and turn on a slow morph animation.",
    icon: "bubble_chart",
    category: "design",
    subject: "Your settings",
    tags: ["css blob", "blob generator", "organic shape css", "border-radius blob", "blob animation"],
    related: ["border-radius", "gradient-generator", "mesh-gradient-generator", "css-shadow"],
    faqs: [
      { q: "How can border-radius make a blob?", a: "border-radius accepts separate horizontal and vertical radii for each corner (the values either side of the slash). Uneven values bend each corner differently, which gives an organic shape." },
      { q: "Does the animation respect reduced motion?", a: "Yes. The CSS turns the animation off for people who set their system to reduce motion." },
    ],
  },
  /* ---------------- backgrounds ---------------- */
  {
    slug: "gradient-generator",
    title: "CSS Gradient Generator",
    desc: "Linear, radial and conic CSS gradients, blended in OKLab or OKLCH for smoother colour.",
    heroDesc:
      "List your colours and positions, pick linear, radial or conic, and copy the CSS gradient. Choose to blend in OKLab or OKLCH to avoid the dull grey band that plain sRGB gradients get between opposite colours; a fallback line is included for older browsers.",
    icon: "gradient",
    category: "design",
    subject: "Your settings",
    tags: ["css gradient generator", "linear gradient", "radial gradient", "conic gradient", "oklch gradient", "background gradient"],
    related: ["mesh-gradient-generator", "palette-generator", "background-generator", "css-pattern-generator"],
    faqs: [
      { q: "What does 'blend colours in OKLab' do?", a: "It tells the browser to mix the colours in a space where equal steps look equal. Blue to yellow in sRGB passes through grey; in OKLab it stays clean. OKLCH also keeps the colours vivid by going round the hue wheel." },
      { q: "Do all browsers support it?", a: "Current Chrome, Edge, Firefox and Safari do. Older browsers ignore the line, so the generated CSS puts a plain sRGB gradient first as a fallback." },
      { q: "How do I make a hard edge between two colours?", a: "Give the two colours the same position, for example red 50% and blue 50%. The browser then switches colour at that point instead of blending." },
    ],
  },
  {
    slug: "mesh-gradient-generator",
    title: "Mesh Gradient Generator",
    desc: "Soft, blended multi-colour backgrounds from layered radial gradients.",
    heroDesc:
      "Pick a few colours and get a soft mesh gradient made of layered radial gradients, in pure CSS with no image. Press New to rearrange the colour points until you like the layout, and adjust how far each colour spreads.",
    icon: "blur_linear",
    category: "design",
    subject: "Your settings",
    tags: ["mesh gradient", "mesh gradient css", "gradient background", "blurry gradient", "aurora gradient"],
    related: ["gradient-generator", "background-generator", "glassmorphism-generator", "css-noise-generator"],
    faqs: [
      { q: "Is this a real mesh gradient?", a: "CSS has no mesh gradient, so this layers several radial gradients that fade to transparent over a base colour. The result looks the same and stays sharp at any size." },
      { q: "Can I get it as an image?", a: "Yes: the Background Generator makes the same kind of mesh as a PNG or SVG at any screen size, with optional grain." },
    ],
  },
  {
    slug: "css-pattern-generator",
    title: "CSS Pattern Generator",
    desc: "Dots, grids, stripes, checks, zigzags, waves and more as pure CSS backgrounds.",
    heroDesc:
      "Choose a pattern, two colours, a tile size and a line thickness, and copy a repeating background in pure CSS. Simple patterns use gradients only; zigzags, triangles, crosses and waves use a tiny inline SVG, so there's still no image file to host.",
    icon: "pattern",
    category: "design",
    subject: "Your settings",
    tags: ["css pattern generator", "css background pattern", "dot pattern", "grid pattern", "stripes css", "checkerboard css"],
    related: ["gradient-generator", "css-noise-generator", "background-generator", "mesh-gradient-generator"],
    faqs: [
      { q: "Will the pattern look sharp on high-resolution screens?", a: "Yes. Gradients and SVG are drawn at the screen's resolution, unlike a PNG tile." },
      { q: "How do I put a pattern over a photo or gradient?", a: "Background images stack: list the pattern first and the photo or gradient after it, separated by a comma, and make the pattern colour partly transparent with the opacity slider." },
    ],
  },
  {
    slug: "css-noise-generator",
    title: "Noise Texture Generator",
    desc: "Grain textures as tiny inline SVG for CSS, or as a tileable PNG.",
    heroDesc:
      "Add film-grain texture to flat colours and gradients. Adjust the grain size, detail and strength, then copy it as CSS (a small inline SVG, no image file) or download a seamless PNG tile, with or without a background colour.",
    icon: "grain",
    category: "design",
    subject: "Your settings",
    tags: ["noise texture", "grain texture", "css noise", "noise generator", "grainy gradient", "film grain png"],
    related: ["mesh-gradient-generator", "background-generator", "css-pattern-generator", "gradient-generator"],
    faqs: [
      { q: "How do I add grain over a gradient?", a: "Use the overlay CSS: it puts the grain in a ::after layer with mix-blend-mode: overlay, so it works over any background, including gradients and images." },
      { q: "Does the PNG tile seamlessly?", a: "Yes. The noise is generated with stitched tile edges, so repeating the PNG shows no seams." },
      { q: "Is the CSS version heavy?", a: "No. It's an SVG filter of well under 1 kB that the browser draws itself, so nothing extra is downloaded." },
    ],
  },
  {
    slug: "background-generator",
    title: "Background Generator",
    desc: "Wallpapers and backgrounds (mesh, aurora, gradients and patterns) at any size, as PNG or SVG.",
    heroDesc:
      "Make a desktop or phone wallpaper, a social preview image or a website background. Pick a size and a style (mesh, aurora, gradient, dots, grid or stripes), add grain if you like, and download a full-resolution PNG or a scalable SVG.",
    icon: "wallpaper",
    category: "design",
    subject: "Your settings",
    tags: ["background generator", "wallpaper generator", "gradient wallpaper", "mesh wallpaper", "4k wallpaper", "desktop background"],
    related: ["mesh-gradient-generator", "css-noise-generator", "gradient-generator", "css-pattern-generator"],
    faqs: [
      { q: "What sizes can I make?", a: "Any size from 16 to 8,192 px per side, with presets for Full HD, QHD and 4K desktops, MacBooks, iPhones, Android phones, iPads and social previews." },
      { q: "PNG or SVG?", a: "Use PNG for wallpapers and anywhere an image is expected. SVG stays sharp at any size and is often smaller, which suits websites." },
    ],
  },
  /* ---------------- fonts ---------------- */
  {
    slug: "font-pairing",
    title: "Font Pairing",
    desc: "Try heading and body font combinations with your own text, and copy the CSS.",
    heroDesc:
      "Browse 20 tested heading and body font pairings, or try any two Google Fonts, with your own heading and paragraph in the preview. Copy the link tags and CSS, with fallback fonts for while they load.",
    icon: "font_download",
    category: "design",
    tags: ["font pairing", "font combinations", "google fonts pairing", "typography pairing", "heading and body fonts"],
    related: ["font-inspector", "type-scale", "clamp-generator", "contrast-checker"],
    privacy:
      "What you type stays in your browser. The preview uses fallback fonts until you turn on “Show the real fonts”; then it downloads the two fonts from Google Fonts, which, like any font host, receives your IP address. Your text is never sent.",
    faqs: [
      { q: "What makes two fonts work together?", a: "Contrast in style with similar proportions: a serif with a sans, or a distinctive display font with a plain text font, where both have similar x-heights. Two fonts that are only slightly different usually look like a mistake." },
      { q: "How many fonts should a site use?", a: "Two is plenty: one for headings, one for text. A single family in two weights is also a good, fast choice." },
      { q: "Can I host the fonts myself?", a: "Yes. These fonts are open source, so you can download them and serve them from your own site. That's faster and keeps your visitors' requests off Google's servers." },
    ],
  },
  {
    slug: "font-inspector",
    title: "Font Preview",
    desc: "Preview a local font file, test variable axes and features, and read its details.",
    heroDesc:
      "Open a TTF, OTF, WOFF or WOFF2 font and preview it with your own text at any size, move its variable-font axes and turn OpenType features on and off. You also see its full name, version, licence, metrics, supported languages and every character it contains.",
    icon: "match_case",
    category: "design",
    subject: "Your font file",
    tags: ["font preview", "font viewer", "ttf viewer", "otf viewer", "woff2 viewer", "variable font tester", "font inspector"],
    related: ["font-pairing", "type-scale", "svg-inspector", "px-to-rem"],
    faqs: [
      { q: "Is the font installed on my computer?", a: "No. It's loaded into this page only while the tab is open, and nothing is uploaded." },
      { q: "Why are some details missing for WOFF2 files?", a: "WOFF2 is compressed with Brotli, which browsers can display but don't let pages unpack. The preview still works; open the TTF or OTF version for the full details." },
      { q: "Can I use the font on my website?", a: "Check the licence shown in the details. The Embedding line also says what the font's maker allows, but the licence text is what counts." },
    ],
  },
  /* ---------------- SVG ---------------- */
  {
    slug: "svg-optimizer",
    title: "SVG Optimizer",
    desc: "Minify SVG files: strip editor data, comments and metadata, round numbers, remove scripts.",
    heroDesc:
      "Paste the SVG that Illustrator, Figma, Inkscape or Sketch exported and get a smaller, cleaner file. The optimizer removes editor data, metadata, comments and unused IDs, rounds coordinates, shortens colours and strips scripts, and shows how many bytes you saved.",
    icon: "compress",
    category: "design",
    subject: "Your SVG",
    tags: ["svg optimizer", "svg minifier", "compress svg", "svgo online", "clean svg", "minify svg"],
    related: ["svg-inspector", "svg-to-png", "css-minifier", "html-minifier"],
    faqs: [
      { q: "Will optimizing change how my SVG looks?", a: "Not at the default 2 decimals for icons and illustrations drawn at normal sizes. If you see small shifts in a very detailed or very small drawing, raise the number of decimals." },
      { q: "Why keep the title?", a: "A <title> gives screen readers a name for a meaningful image. Remove it only for decorative SVGs, which should also have aria-hidden=\"true\"." },
      { q: "Is this the same as SVGO?", a: "It does the safe, common clean-ups that SVGO does by default. It doesn't rewrite shapes into paths or merge paths, which can change how a file behaves when you style or animate it." },
    ],
  },
  {
    slug: "svg-inspector",
    title: "SVG Viewer & Inspector",
    desc: "Preview an SVG safely and check its size, viewBox, colours, elements and anything risky inside.",
    heroDesc:
      "Open or paste an SVG to preview it without running anything inside it, and see its size, viewBox, aspect ratio, elements, colours and fonts. A safety report flags scripts, event handlers, embedded HTML and external files before you put an SVG from somewhere else on your site.",
    icon: "frame_inspect",
    category: "design",
    subject: "Your SVG",
    tags: ["svg viewer", "svg inspector", "view svg online", "svg preview", "svg security", "svg xss"],
    related: ["svg-optimizer", "svg-to-png", "color-tools", "html-viewer"],
    faqs: [
      { q: "Can an SVG be dangerous?", a: "Yes. SVG can contain scripts and event handlers that run when the file is opened directly or pasted into a page. Used in an <img> tag it's safe, because browsers don't run scripts in images." },
      { q: "What is the viewBox?", a: "It defines the SVG's internal coordinate system. With a viewBox, the drawing scales to any width and height; without one, it stays at its original size and gets cropped or padded." },
    ],
  },
  {
    slug: "svg-to-png",
    title: "SVG to PNG",
    desc: "Convert SVG to PNG, WebP or JPEG at any size or scale.",
    heroDesc:
      "Turn an SVG into a sharp PNG, WebP or JPEG at 2×, 4× or any width up to 8,192 px, with a transparent or solid background. The conversion happens in your browser, so the file never leaves your device.",
    icon: "image",
    category: "design",
    subject: "Your SVG",
    tags: ["svg to png", "convert svg to png", "svg to jpg", "svg to webp", "rasterize svg", "svg converter"],
    related: ["svg-inspector", "svg-optimizer", "background-generator", "image-compressor"],
    faqs: [
      { q: "Why does my text look different in the PNG?", a: "SVG text is drawn with fonts installed on your device. If the SVG uses a font you don't have, a fallback is used. Convert the text to outlines in your design app first for an exact result." },
      { q: "Why is part of my image missing?", a: "For safety, browsers don't load external files (linked images or fonts) when drawing an SVG as an image. Embed images in the SVG instead of linking them." },
    ],
  },
];
