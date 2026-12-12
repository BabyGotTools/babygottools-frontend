/**
 * Kit Files tools: eight on the Everyday hub, the batch image processor on the Image hub.
 * Folded in, not built twice: `zip-browser` → ZIP Extractor (it lists the archive before extracting),
 * `file-type-detector` → File Inspector (identifying the type is its first result),
 * `folder-inspector` → File Size Analyzer (one folder analysis covers sizes and counts by type).
 */
import type { KitToolDef } from "./defineKitTool";

const local = (what: string) => `No. ${what} on this device by your browser. Nothing is uploaded, stored or logged.`;

export const kitFilesDefs: KitToolDef[] = [
  {
    slug: "zip-tool",
    title: "ZIP Extractor",
    desc: "Look inside a ZIP and extract one file, a selection or everything.",
    heroDesc:
      "Open a ZIP to see every file with its size, packed size and date, without unpacking it. Download single files, a selection as a new ZIP, or extract everything into a folder.",
    icon: "unarchive",
    tags: ["unzip online", "zip extractor", "open zip file", "zip viewer", "extract zip", "archive browser"],
    related: ["zip-create", "file-inspector", "file-size-analyzer", "batch-rename"],
    privacy: local("The archive is read and unpacked"),
    faqs: [
      { q: "Can it open password-protected ZIPs?", a: "No. Locked files are listed and marked, but can't be extracted here. Use 7-Zip or your system's archive tool with the password." },
      { q: "Does it open RAR or 7z files?", a: "No, only ZIP and ZIP-based files such as DOCX, XLSX, EPUB, JAR and APK. The File Inspector can tell you what kind of archive you have." },
      { q: "Is it safe to extract a ZIP from someone I don't know?", a: "Paths that try to escape the folder (using .. or an absolute path) are flagged and cleaned before writing. Still, only open the extracted files if you trust where they came from." },
    ],
  },
  {
    slug: "zip-create",
    title: "ZIP Creator",
    desc: "Bundle files and folders into a ZIP, keeping the folder structure.",
    heroDesc:
      "Add files or whole folders and download them as one ZIP, with folders kept inside it. Photos, videos and other already-compressed files are stored as they are, which is faster and loses nothing.",
    icon: "folder_zip",
    tags: ["create zip", "zip files online", "compress folder", "make zip", "zip maker"],
    related: ["zip-tool", "batch-rename", "batch-images", "file-size-analyzer"],
    privacy: local("Your files are zipped"),
    faqs: [
      { q: "Why is my ZIP barely smaller than the files?", a: "Photos, videos, music and Office files are already compressed, so zipping them again saves almost nothing. Text, code and raw data shrink the most." },
      { q: "Is there a size limit?", a: "Your browser keeps everything in memory while zipping, so very large sets (more than about 1 GB) may fail. Split them into a few ZIPs." },
    ],
  },
  {
    slug: "batch-rename",
    title: "Batch Rename Files",
    desc: "Rename many files with a pattern, numbering and find and replace.",
    heroDesc:
      "Build new names from a pattern with numbers, dates and the original name, plus find and replace, letter case and a new extension. Every new name is previewed and checked for clashes before you download the renamed copies as a ZIP.",
    icon: "drive_file_rename_outline",
    tags: ["batch rename", "bulk rename files", "rename multiple files", "file renamer", "rename photos"],
    related: ["zip-create", "case-converter", "duplicate-files", "batch-images"],
    privacy: local("Your files are renamed"),
    faqs: [
      { q: "Does it rename the files on my computer?", a: "No. Browsers aren't allowed to change files on your disk, so you get renamed copies in a ZIP and your originals stay as they were." },
      { q: "How does numbering work?", a: "{n} adds a number padded to the same width for every file (01–12, or 001–120). {n:4} forces four digits. Choose the order the numbers follow: name, date modified, size or the order you added them." },
      { q: "Can I use regular expressions?", a: "Yes. Turn on \"Regular expression\" and use $1, $2 in the replacement for captured groups, for example find (\\d+)-(\\d+) and replace with $2-$1." },
    ],
  },
  {
    slug: "duplicate-files",
    title: "Duplicate File Finder",
    desc: "Find identical files in a folder by their contents, whatever their names.",
    heroDesc:
      "Drop a folder and find files whose contents are exactly the same, even when the names differ. Only files of the same size are read and compared by SHA-256, so even big folders are quick.",
    icon: "file_copy",
    tags: ["duplicate file finder", "find duplicate files", "duplicate photos", "identical files", "free up space"],
    related: ["file-compare", "file-size-analyzer", "hash-generator", "csv-duplicates"],
    privacy: local("Your files are compared"),
    faqs: [
      { q: "How does it know two files are the same?", a: "It groups files by size, then computes a SHA-256 fingerprint of each one in a group. Files with the same fingerprint have the same contents, byte for byte." },
      { q: "Will it find similar photos?", a: "No, only exact copies. A photo that was resized, edited or saved again has different bytes and counts as a different file." },
      { q: "Can it delete the duplicates?", a: "Browsers can't delete files. You get a list (and a CSV) of every set, to clean up in your file manager." },
    ],
  },
  {
    slug: "file-compare",
    title: "File Compare",
    desc: "Check whether two files are byte-for-byte identical, and where they differ.",
    heroDesc:
      "Choose two files to see whether they are exact copies, with the SHA-256 of each. If they differ, you see how many bytes differ and the bytes around the first difference side by side.",
    icon: "compare",
    tags: ["compare two files", "binary compare", "file checksum compare", "are files identical", "byte compare"],
    related: ["duplicate-files", "hash-generator", "hex-viewer", "text-diff"],
    privacy: local("Both files are read"),
    faqs: [
      { q: "Do the names or dates matter?", a: "No. Only the contents are compared, so a renamed copy still counts as identical." },
      { q: "How do I compare text files line by line?", a: "Use the Text Diff tool, which shows added and removed lines. This tool compares raw bytes, so it works for any kind of file." },
    ],
  },
  {
    slug: "file-inspector",
    title: "File Inspector & Type Detector",
    desc: "Identify any file by its contents and see its signature, hashes and first bytes.",
    heroDesc:
      "Find out what a file really is from the bytes at its start, not its name, and get a warning when the extension doesn't match. You also see its size, dates, entropy, SHA-256, SHA-1 and MD5, and the first 256 bytes in hex.",
    icon: "plagiarism",
    tags: ["file type detector", "what file type is this", "file signature", "magic number", "file inspector", "identify file"],
    related: ["hex-viewer", "mime-lookup", "hash-generator", "zip-tool"],
    privacy: local("The file is read"),
    faqs: [
      { q: "How can it tell the type without the extension?", a: "Most formats start with a fixed signature, or \"magic number\": PNG files begin with ‰PNG, PDFs with %PDF, ZIPs with PK. Over 80 formats are recognised, and ZIP-based ones like DOCX and APK are told apart by what's inside." },
      { q: "Why would the extension be wrong?", a: "Sometimes a file was renamed by mistake or saved with the wrong name. It can also be a trick: malware is often disguised as a PDF or photo. Be careful with files whose contents don't match their name." },
      { q: "What does entropy tell me?", a: "How random the bytes are, from 0 to 8 bits per byte. Text scores around 4–5; compressed or encrypted data scores close to 8." },
    ],
  },
  {
    slug: "file-size-analyzer",
    title: "Folder Size Analyzer",
    desc: "See what takes up space in a folder, with counts by type and the largest files.",
    heroDesc:
      "Drop a folder to see which subfolders and files use the most space, and click a folder to look inside. Totals by kind of file and by extension and a list of the largest files show where the space goes.",
    icon: "pie_chart",
    tags: ["folder size", "disk space analyzer", "what is taking up space", "folder overview", "count files by type"],
    related: ["duplicate-files", "zip-create", "batch-images", "file-inspector"],
    privacy: local("Only names, sizes and dates are read"),
    faqs: [
      { q: "Does it read my files?", a: "No. It only uses each file's name, size and date from the folder listing, so even a huge folder is analysed in seconds." },
      { q: "Why are some files missing?", a: "Browsers skip some hidden system files when you choose a folder. The total can therefore be a little lower than your file manager shows." },
    ],
  },
  {
    slug: "hex-viewer",
    title: "Hex Viewer",
    desc: "Every byte of a file in hex and ASCII, with search, go to offset and a data inspector.",
    heroDesc:
      "Open any file and scroll through its bytes in hex with the ASCII text beside them. Jump to an offset, search for text or hex bytes, and see what the selected bytes mean as numbers, characters or a date.",
    icon: "data_array",
    tags: ["hex viewer", "hex editor online", "view file bytes", "binary viewer", "hex dump"],
    related: ["file-inspector", "hex-encoder", "file-compare", "bytes-converter"],
    privacy: local("The file is read"),
    faqs: [
      { q: "Can I edit the bytes?", a: "Not yet; this is a viewer. It can open large files because only the rows on screen are drawn." },
      { q: "What's little-endian?", a: "The order of bytes in a number. Intel and ARM processors, and most file formats, store the smallest byte first (little-endian); PNG, JPEG and network data store the largest first (big-endian)." },
    ],
  },
];

export const kitFilesImageDefs: KitToolDef[] = [
  {
    slug: "batch-images",
    title: "Batch Image Processor",
    desc: "Resize, convert and compress many images at once, then download a ZIP.",
    heroDesc:
      "Drop a set of photos or a folder and resize, convert to JPEG, WebP or PNG and compress them all with the same settings. You see the size before and after for each image and download them together as a ZIP.",
    icon: "photo_library",
    tags: ["batch resize images", "bulk image converter", "compress multiple images", "resize photos", "convert to webp"],
    related: ["image-compressor", "image-resizer", "social-image-resizer", "exif-stripper"],
    privacy: local("Your images are processed"),
    faqs: [
      { q: "Will my photos lose quality?", a: "JPEG and WebP at 80–85% quality look the same as the original to most people and are much smaller. Choose PNG or 100% to keep every detail." },
      { q: "What happens to EXIF data?", a: "It's removed, including GPS location, because each image is redrawn. Photos are turned the right way up first." },
      { q: "Can it open HEIC photos from an iPhone?", a: "Only in browsers that can show HEIC (Safari). Elsewhere those files are listed with an error. On an iPhone, choose Settings › Camera › Formats › Most Compatible to take JPEG photos instead." },
    ],
  },
];
