/**
 * Kit Social tools. The text tools are listed on the Text hub, the image tools on the Image hub.
 * Folded in, not built twice: `line-break-formatter` → Caption Formatter (keeping blank lines in Instagram and
 * LinkedIn posts is the first thing it does).
 */
import type { KitToolDef } from "./defineKitTool";

const imagePrivacy =
  "No. The image is drawn by your browser on this device, and any photo you add is read locally. Nothing is uploaded, stored or logged.";

export const kitSocialTextDefs: KitToolDef[] = [
  {
    slug: "caption-formatter",
    title: "Caption Formatter",
    desc: "Keep blank lines in Instagram and LinkedIn captions and tidy your hashtags.",
    heroDesc:
      "Paste a caption and get a version whose empty lines survive posting, with trailing spaces removed. Hashtags can be moved to the end, split out for a first comment or removed, with repeats dropped.",
    icon: "notes",
    subject: "Your caption",
    tags: ["instagram line breaks", "caption formatter", "line break formatter", "linkedin line breaks", "instagram spacing", "blank lines"],
    related: ["hashtag-formatter", "social-character-counter", "extract-hashtags", "thread-splitter"],
    faqs: [
      { q: "Why do my line breaks disappear on Instagram?", a: "Instagram and some other apps drop empty lines and trailing spaces when you post from certain devices. Putting an invisible character (U+2800, Braille Pattern Blank) on each empty line keeps the gap, because the line is no longer empty." },
      { q: "Is the invisible character safe to use?", a: "Yes. It is an ordinary Unicode character that shows as blank space. Screen readers skip it. If you'd rather not use it, choose \"Keep with a dot\" for a visible marker." },
      { q: "Should hashtags go in the caption or the first comment?", a: "Both work for discovery on Instagram. Moving them to the end or to a first comment keeps the caption easier to read." },
    ],
  },
  {
    slug: "hashtag-formatter",
    title: "Hashtag Formatter",
    desc: "Turn words and phrases into clean, unique #CamelCase hashtags.",
    heroDesc:
      "Type topics one per line or separated by commas and get hashtags with spaces and punctuation removed. CamelCase makes long tags easier to read and screen readers say them word by word, and repeats are dropped.",
    icon: "tag",
    subject: "Your text",
    tags: ["hashtag generator", "camelcase hashtags", "hashtag maker", "make hashtags", "instagram hashtags", "tag formatter"],
    related: ["extract-hashtags", "caption-formatter", "social-character-counter", "case-converter"],
    faqs: [
      { q: "Why use CamelCase hashtags?", a: "#SummerRoadTrip is easier to read than #summerroadtrip, and screen readers read each word instead of guessing. Platforms treat both spellings as the same tag." },
      { q: "Why was one of my words skipped?", a: "A hashtag made only of numbers, like #2026, doesn't become a link on Instagram, X or LinkedIn, so it is left out. Add a word, as in #Summer2026." },
      { q: "How many hashtags should I use?", a: "Instagram allows up to 30 per post; X and LinkedIn posts usually do best with 1 to 3. The limit box cuts the list at the number you set." },
    ],
  },
  {
    slug: "social-character-counter",
    title: "Social Media Character Counter",
    desc: "Live counts against the limits of X, Instagram, LinkedIn, TikTok, YouTube, SEO and SMS.",
    heroDesc:
      "Type once and see how your text measures up on every platform, counted the way each one counts. X counts links as 23 and emoji as 2, and an SMS switches to 70 characters as soon as it contains an emoji.",
    icon: "data_usage",
    subject: "Your text",
    tags: ["character counter", "twitter character count", "instagram caption length", "linkedin character limit", "sms character count", "meta description length"],
    related: ["word-counter", "thread-splitter", "caption-formatter", "hashtag-formatter"],
    faqs: [
      { q: "Why is my X count higher than the number of letters?", a: "X gives every link a length of 23, however long it is, and counts emoji and characters from scripts like Chinese, Japanese and Korean as 2." },
      { q: "Why does one emoji make my SMS cost more?", a: "A text message made only of basic characters fits 160 of them. One character outside that set, like an emoji or a curly quote, switches the whole message to Unicode, which fits 70, and longer messages are split into parts of 67." },
      { q: "How up to date are the limits?", a: "They were checked in December 2026. Platforms change limits from time to time; the note under each one explains anything unusual." },
    ],
  },
  {
    slug: "thread-splitter",
    title: "Thread Splitter",
    desc: "Split long text into numbered posts for X, Threads, Bluesky or Mastodon.",
    heroDesc:
      "Paste a long post and get a thread where every part fits the platform's limit, split at sentence ends rather than mid-word. Each post is numbered and has its own copy button.",
    icon: "view_agenda",
    subject: "Your text",
    tags: ["thread maker", "tweet splitter", "twitter thread", "threads splitter", "bluesky thread", "mastodon thread"],
    related: ["social-character-counter", "caption-formatter", "word-counter", "bold-text-generator"],
    faqs: [
      { q: "Where does it split the text?", a: "It fills each post with whole sentences. If a sentence is too long for one post, it breaks between words. With \"Start a new post at each paragraph\" on, every paragraph starts a new post." },
      { q: "Do the numbers count towards the limit?", a: "Yes. The space for \"1/5\" or \"(1/5)\" is set aside in every post, so the numbered posts still fit." },
      { q: "How are links counted?", a: "On X and Mastodon every link counts as 23 characters, as those platforms count them. Threads and Bluesky count the characters you see." },
    ],
  },
];

const sizeFaq = (what: string, size: string) => ({ q: `What size should ${what} be?`, a: size });

export const kitSocialImageDefs: KitToolDef[] = [
  {
    slug: "social-image-maker",
    title: "Social Media Image Maker",
    desc: "Post images for every platform with a headline, background colour, gradient or photo.",
    heroDesc:
      "Pick a platform size, type a headline and choose a colour, gradient or photo, and download a PNG or JPEG at the exact size. Guides show which parts each platform covers or crops.",
    icon: "imagesmode",
    tags: ["social media image maker", "post image generator", "social media graphics", "quote image maker", "banner maker"],
    related: ["social-image-resizer", "instagram-post-image", "og-image-maker", "youtube-thumbnail-image"],
    privacy: imagePrivacy,
    faqs: [
      { q: "Which sizes are included?", a: "Instagram square, portrait and story, LinkedIn banner and post, Open Graph, X header and post, YouTube banner and thumbnail, Facebook and Pinterest, each at the size the platform recommends." },
      { q: "Are the guides in the downloaded image?", a: "No. The safe-area guides are drawn over the preview only, to show where buttons, profile photos or crops will cover your design." },
      { q: "Can I use my own fonts?", a: "Not yet. You can choose from four open fonts that are built in: a sans, a rounded sans, a serif and a monospace font." },
    ],
  },
  {
    slug: "instagram-post-image",
    title: "Instagram Post Maker (1080×1080)",
    desc: "Square and 4:5 Instagram posts with text, colour or photo backgrounds.",
    heroDesc:
      "Make a square 1080 × 1080 or portrait 1080 × 1350 Instagram post with your text on a colour, gradient or photo. A guide shows the 3:4 crop your profile grid uses.",
    icon: "photo_camera",
    tags: ["instagram post size", "instagram post maker", "1080x1080", "instagram quote post", "instagram template"],
    related: ["instagram-story-image", "caption-formatter", "hashtag-formatter", "social-image-resizer"],
    privacy: imagePrivacy,
    faqs: [
      sizeFaq("an Instagram post", "1080 × 1080 for a square post or 1080 × 1350 for portrait (4:5), which takes up more of the feed. Instagram shrinks anything larger to 1080 pixels wide."),
      { q: "Why does my post look cropped on my profile?", a: "The profile grid shows posts as 3:4 tiles, so a square post loses a strip on each side there. Keep important text inside the guide." },
    ],
  },
  {
    slug: "instagram-story-image",
    title: "Instagram Story Maker (1080×1920)",
    desc: "Stories and Reels covers with the areas Instagram covers marked.",
    heroDesc:
      "Make a 1080 × 1920 story or Reels cover with text on a colour or photo. The top and bottom bands where Instagram draws your name, the progress bar and the reply box are marked, and text is kept clear of them.",
    icon: "smartphone",
    tags: ["instagram story size", "story maker", "1080x1920", "reels cover", "story template", "instagram story safe zone"],
    related: ["instagram-post-image", "social-image-maker", "social-image-resizer", "caption-formatter"],
    privacy: imagePrivacy,
    faqs: [
      sizeFaq("an Instagram story", "1080 × 1920 pixels, a 9:16 ratio. The same size works for Reels, TikTok and YouTube Shorts covers."),
      { q: "Where should I keep text on a story?", a: "Out of the top 250 pixels and the bottom 340 pixels. Instagram puts your profile name and the progress bar at the top and the reply box at the bottom." },
    ],
  },
  {
    slug: "linkedin-banner-image",
    title: "LinkedIn Banner Maker (1584×396)",
    desc: "A LinkedIn profile background banner with the profile photo area marked.",
    heroDesc:
      "Make a 1584 × 396 LinkedIn background banner with your headline, website or tagline. A guide marks the lower-left corner your profile photo covers on desktop.",
    icon: "badge",
    tags: ["linkedin banner size", "linkedin background photo", "1584x396", "linkedin cover", "linkedin header"],
    related: ["linkedin-post-image", "profile-picture-maker", "x-header-image", "social-image-maker"],
    privacy: imagePrivacy,
    faqs: [
      sizeFaq("a LinkedIn banner", "1584 × 396 pixels (4:1). LinkedIn accepts JPG or PNG up to 8 MB."),
      { q: "Why is part of my banner hidden?", a: "Your profile photo sits over the lower left of the banner on desktop, and phones show it smaller with the sides cropped. Right-aligned or centred text is safest." },
    ],
  },
  {
    slug: "linkedin-post-image",
    title: "LinkedIn Post Image Maker (1200×627)",
    desc: "Feed images and article covers for LinkedIn.",
    heroDesc:
      "Make a 1200 × 627 image for a LinkedIn post or article cover, with a headline and a small label on a colour, gradient or photo. It is also the size LinkedIn uses for link previews.",
    icon: "work",
    tags: ["linkedin post size", "linkedin image size", "1200x627", "linkedin article cover", "linkedin graphic"],
    related: ["linkedin-banner-image", "og-image-maker", "social-character-counter", "social-image-maker"],
    privacy: imagePrivacy,
    faqs: [
      sizeFaq("a LinkedIn post image", "1200 × 627 pixels for a landscape image or link preview. Square 1200 × 1200 also works well in the feed; use the Social Media Image Maker for other sizes."),
      { q: "How much text should go on the image?", a: "A short headline of up to about eight words. Most people see the image on a phone, where small text is hard to read." },
    ],
  },
  {
    slug: "og-image-maker",
    title: "Open Graph Image Maker (1200×630)",
    desc: "Link-preview images for websites and blog posts.",
    heroDesc:
      "Make the 1200 × 630 image that appears when someone shares your page on social media or in a chat app. A guide shows the square that some apps crop it to.",
    icon: "link",
    tags: ["og image", "open graph image", "1200x630", "link preview image", "social share image", "og:image generator"],
    related: ["linkedin-post-image", "social-image-maker", "x-post-image", "favicon-generator"],
    privacy: imagePrivacy,
    faqs: [
      sizeFaq("an Open Graph image", "1200 × 630 pixels (about 1.91:1). Facebook, LinkedIn, X, Slack and most chat apps use it as is."),
      { q: "How do I add it to my page?", a: "Upload the image to your site and add <meta property=\"og:image\" content=\"https://your-site/image.png\"> to the page's <head>, plus <meta name=\"twitter:card\" content=\"summary_large_image\"> for X." },
      { q: "Why does my preview show only the middle?", a: "Some chat apps show link previews as a small square. Keep the main words inside the square guide." },
    ],
  },
  {
    slug: "x-header-image",
    title: "X / Twitter Header Maker (1500×500)",
    desc: "A profile header with the profile photo overlap marked.",
    heroDesc:
      "Make a 1500 × 500 header for your X profile with a headline on a colour, gradient or photo. A guide marks where your profile photo overlaps the bottom left.",
    icon: "panorama",
    tags: ["twitter header size", "x header", "1500x500", "twitter banner", "x banner maker"],
    related: ["x-post-image", "profile-picture-maker", "linkedin-banner-image", "social-image-maker"],
    privacy: imagePrivacy,
    faqs: [
      sizeFaq("an X header", "1500 × 500 pixels (3:1). X accepts JPG, PNG or GIF up to 5 MB."),
      { q: "Why is my header cropped differently on my phone?", a: "X fits the header to each screen, which can trim the top and bottom a little. Keep text near the middle and away from the bottom left, where your photo sits." },
    ],
  },
  {
    slug: "x-post-image",
    title: "X / Twitter Post Image Maker (1600×900)",
    desc: "16:9 images for X posts that aren't cropped in the feed.",
    heroDesc:
      "Make a 1600 × 900 image for an X post with a headline on a colour, gradient or photo. A single 16:9 image is shown in the feed without cropping.",
    icon: "chat",
    tags: ["twitter image size", "x post image", "1600x900", "tweet image", "twitter graphic"],
    related: ["x-header-image", "thread-splitter", "social-character-counter", "og-image-maker"],
    privacy: imagePrivacy,
    faqs: [
      sizeFaq("an image for an X post", "1600 × 900 pixels (16:9) for one image. With two or more images in a post, X crops each one, so keep the main subject in the middle."),
      { q: "Does the image count towards the 280 characters?", a: "No. Images, videos and GIFs don't use any of the character limit." },
    ],
  },
  {
    slug: "youtube-banner-image",
    title: "YouTube Banner Maker (2560×1440)",
    desc: "Channel art with the TV, desktop and mobile safe areas marked.",
    heroDesc:
      "Make 2560 × 1440 channel art with your channel name and schedule. Guides show the strip computers display and the 1546 × 423 area every device shows, and the text is kept inside it.",
    icon: "smart_display",
    tags: ["youtube banner size", "youtube channel art", "2560x1440", "youtube banner maker", "youtube safe area"],
    related: ["youtube-thumbnail-image", "profile-picture-maker", "social-image-maker", "x-header-image"],
    privacy: imagePrivacy,
    faqs: [
      sizeFaq("a YouTube banner", "2560 × 1440 pixels, up to 6 MB. TVs show all of it, computers show a 2560 × 423 strip across the middle, and phones show only the centre 1546 × 423."),
      { q: "Why is my channel name cut off on phones?", a: "Anything outside the centre 1546 × 423 area can be cropped on phones and tablets. Keep text and logos inside the \"Safe on every device\" guide." },
    ],
  },
  {
    slug: "youtube-thumbnail-image",
    title: "YouTube Thumbnail Maker (1280×720)",
    desc: "Bold 16:9 thumbnails with big, readable text.",
    heroDesc:
      "Make a 1280 × 720 thumbnail with a few big words on a colour or a frame from your video. The bottom-right corner where YouTube shows the video length is marked.",
    icon: "video_library",
    tags: ["youtube thumbnail size", "thumbnail maker", "1280x720", "youtube thumbnail template", "video thumbnail"],
    related: ["youtube-banner-image", "social-image-maker", "social-image-resizer", "image-compressor"],
    privacy: imagePrivacy,
    faqs: [
      sizeFaq("a YouTube thumbnail", "1280 × 720 pixels (16:9), under 2 MB, as JPG or PNG. If the PNG is too big, download JPEG instead."),
      { q: "How much text should a thumbnail have?", a: "Three to five words. Thumbnails are often seen at about 170 pixels wide on phones, so use the largest text that fits." },
    ],
  },
  {
    slug: "social-image-resizer",
    title: "Social Media Image Resizer",
    desc: "Fit one photo to every platform size at once, with safe areas shown.",
    heroDesc:
      "Choose a photo and see it at every social size you need, cropped where you choose or fitted whole on a blurred copy or a colour. Save each one or download them all as a ZIP.",
    icon: "crop",
    tags: ["resize image for instagram", "social media image sizes", "image resizer for social media", "crop for instagram", "photo resizer"],
    related: ["image-resizer", "social-image-maker", "profile-picture-maker", "image-compressor"],
    privacy: imagePrivacy,
    faqs: [
      { q: "What's the difference between crop and fit?", a: "Fill and crop fills the whole size and cuts off what doesn't fit; the position sliders choose what stays. Fit keeps the whole photo and fills the gaps with a blurred copy of it or a colour." },
      { q: "Will it make my photo bigger?", a: "It draws the photo at the exact platform size. A small photo will be scaled up and may look soft, so start from the largest copy you have." },
    ],
  },
  {
    slug: "profile-picture-maker",
    title: "Profile Picture Maker",
    desc: "Round or square avatars from any photo, with zoom, ring and background.",
    heroDesc:
      "Crop a photo into a round, rounded or square profile picture, zoom and move it into place, and add a coloured ring. Previews at small sizes show how it looks in comments and chats.",
    icon: "account_circle",
    tags: ["profile picture maker", "avatar maker", "circle crop", "round profile picture", "pfp maker"],
    related: ["social-image-resizer", "linkedin-banner-image", "x-header-image", "image-compressor"],
    privacy: imagePrivacy,
    faqs: [
      { q: "Why download a round PNG if the platform makes it round anyway?", a: "Most platforms crop to a circle for you, and a square image works fine there. A round PNG with transparent corners is useful for slides, websites and email signatures." },
      { q: "What size should a profile picture be?", a: "400 × 400 is enough for most platforms; 800 or 1080 keeps it sharp on high-resolution screens. All the main platforms show it at under 200 pixels." },
    ],
  },
];
