/** Kit Text tools: compact definitions, expanded in data/textTools.ts. */
import type { KitToolDef } from "./defineKitTool";

export const kitTextDefs: KitToolDef[] = [
  {
    slug: "remove-empty-lines",
    title: "Remove Empty Lines",
    desc: "Delete blank lines from any text, or squeeze them down to one.",
    heroDesc:
      "Paste text and every blank line disappears, including lines that only hold spaces or tabs. Choose to keep a single blank line between paragraphs if you want the blocks to stay readable.",
    icon: "format_line_spacing",
    tags: ["empty lines", "blank lines", "remove", "clean text", "whitespace"],
    related: ["remove-duplicate-lines", "trim-whitespace", "remove-extra-spaces", "text-cleaner"],
    faqs: [
      {
        q: "Does a line with only spaces count as empty?",
        a: "Yes, by default. Turn off “Count lines with only spaces as empty” to remove only lines that contain nothing at all.",
      },
      {
        q: "Can I keep paragraph breaks?",
        a: "Turn on “Keep one blank line between blocks”. Runs of blank lines become a single blank line instead of being removed.",
      },
    ],
  },
  {
    slug: "trim-whitespace",
    title: "Trim Whitespace",
    desc: "Remove spaces and tabs at the start and end of every line.",
    heroDesc:
      "Strip the spaces, tabs and non-breaking spaces that sit at the start or end of each line. Trim both ends, or only one side when you want to keep indentation or line-end spacing.",
    icon: "format_indent_decrease",
    tags: ["trim", "whitespace", "spaces", "tabs", "indentation", "clean text"],
    related: ["remove-extra-spaces", "remove-empty-lines", "whitespace-visualizer", "text-cleaner"],
    faqs: [
      {
        q: "Which characters count as whitespace?",
        a: "Spaces, tabs, non-breaking spaces and the other Unicode space characters. Letters, numbers and punctuation are never touched.",
      },
      {
        q: "Can I remove indentation but keep trailing spaces?",
        a: "Yes. Set Trim to “Start of line only”. “End of line only” does the opposite.",
      },
    ],
  },
  {
    slug: "remove-extra-spaces",
    title: "Remove Extra Spaces",
    desc: "Collapse double and triple spaces into one, without merging lines.",
    heroDesc:
      "Every run of two or more spaces becomes a single space, so pasted text from PDFs, emails and old documents reads cleanly again. Line breaks stay exactly where they were.",
    icon: "space_bar",
    tags: ["extra spaces", "double spaces", "collapse", "whitespace", "clean text"],
    related: ["trim-whitespace", "remove-empty-lines", "text-cleaner", "whitespace-visualizer"],
    faqs: [
      {
        q: "Will my line breaks be removed?",
        a: "No. Only spaces within a line are collapsed. Each line stays on its own line.",
      },
      {
        q: "What happens to tabs?",
        a: "By default a tab becomes a single space. Turn off “Turn tabs into single spaces too” to keep tabs, for example in code or tab-separated data.",
      },
    ],
  },
  {
    slug: "reverse-lines",
    title: "Reverse Lines",
    desc: "Flip the order of lines, or reverse the words or letters in each line.",
    heroDesc:
      "Turn a list upside down so the last line comes first, for example to read a log newest-first. You can also reverse the words or the letters inside every line.",
    icon: "swap_vert",
    tags: ["reverse", "lines", "flip", "order", "backwards", "mirror text"],
    related: ["sort-lines", "shuffle-lines", "remove-duplicate-lines", "upside-down-text"],
    faqs: [
      {
        q: "Does it keep emoji and accented letters intact when reversing characters?",
        a: "Yes. Text is split by Unicode code point, so letters like é and most emoji stay whole instead of turning into broken symbols.",
      },
      {
        q: "What happens to a blank line at the end?",
        a: "A final line break stays at the end of the result rather than becoming an empty first line.",
      },
    ],
  },
  {
    slug: "shuffle-lines",
    title: "Shuffle Lines",
    desc: "Put the lines of a list in a random order.",
    heroDesc:
      "Paste a list of names, questions or tasks and get them back in a fair random order. Press New for another shuffle.",
    icon: "shuffle",
    tags: ["shuffle", "randomize", "random order", "lines", "list"],
    related: ["sort-lines", "reverse-lines", "remove-duplicate-lines", "remove-empty-lines"],
    faqs: [
      {
        q: "Is the shuffle really random?",
        a: "Yes. It uses the Fisher–Yates method with your browser's cryptographic random number generator, so every order is equally likely.",
      },
      {
        q: "How do I get a different order?",
        a: "Press New above the result. Each press shuffles the list again.",
      },
    ],
  },
  {
    slug: "sort-lines",
    title: "Sort Lines",
    desc: "Sort a list alphabetically, in natural number order or by length.",
    heroDesc:
      "Put any list in order. Alphabetical sorting understands accents and ignores case; natural sorting puts “item 2” before “item 10”; length sorting puts the shortest lines first. Reverse the order or drop duplicates in the same step.",
    icon: "sort_by_alpha",
    tags: ["sort", "alphabetical", "natural sort", "order", "lines", "list", "a-z"],
    popularity: 70,
    related: ["remove-duplicate-lines", "reverse-lines", "shuffle-lines", "remove-empty-lines"],
    faqs: [
      {
        q: "What is natural sorting?",
        a: "Numbers inside the text are compared as numbers, so “file 2” comes before “file 10”. Plain alphabetical sorting would put “file 10” first because “1” comes before “2”.",
      },
      {
        q: "Are uppercase and lowercase sorted separately?",
        a: "Not by default: “apple” and “Apple” sort together. Turn on Case sensitive to keep them apart, with uppercase first.",
      },
    ],
  },
  {
    slug: "line-numbers",
    title: "Line Numbers",
    desc: "Number every line of a text, or strip numbers that are already there.",
    heroDesc:
      "Add 1, 2, 3… to the start of each line for recipes, steps, code reviews or scripts, with your choice of format and starting number. Switch to Remove to clean numbers out of text you copied from somewhere else.",
    icon: "format_list_numbered",
    tags: ["line numbers", "number lines", "numbered list", "remove numbers", "enumerate"],
    related: ["sort-lines", "remove-empty-lines", "trim-whitespace", "reverse-lines"],
    faqs: [
      {
        q: "Which number formats can it remove?",
        a: "Numbers at the start of a line followed by a dot, bracket, colon, dash, pipe, tab or space, such as “12.”, “12)”, “12:”, “12 |”. Numbers in the middle of a line are left alone.",
      },
      {
        q: "Can I start counting from a number other than 1?",
        a: "Yes. Set “Start at” to any whole number, for example 0 or 100.",
      },
    ],
  },
  {
    slug: "extract-emails",
    title: "Extract Emails",
    desc: "Pull every email address out of a block of text.",
    heroDesc:
      "Paste an email thread, a web page or a spreadsheet column and get a clean list of every email address in it. Duplicates are removed and you can copy the list comma- or semicolon-separated, ready for the To field.",
    icon: "alternate_email",
    tags: ["extract emails", "email finder", "email addresses", "parse", "list"],
    popularity: 65,
    related: ["extract-urls", "extract-phone-numbers", "extract-mentions", "remove-duplicate-lines"],
    faqs: [
      {
        q: "Are duplicates with different capital letters merged?",
        a: "Yes. Email addresses are not case-sensitive in practice, so Sales@Example.com and sales@example.com count as one. The first spelling found is kept.",
      },
      {
        q: "Why is an address like name@localhost not found?",
        a: "Only addresses with a real domain ending, such as .com or .co.uk, are matched. That avoids picking up code, file paths and @mentions by mistake.",
      },
    ],
  },
  {
    slug: "extract-urls",
    title: "Extract URLs",
    desc: "Pull every link out of text, or list just the domains.",
    heroDesc:
      "Paste an article, chat log or HTML source and get every web address in it as a clean list. Full stops and brackets around a link are left out, and you can reduce the list to unique domains.",
    icon: "link",
    tags: ["extract urls", "link extractor", "find links", "domains", "url list"],
    popularity: 62,
    related: ["extract-emails", "markdown-link-extractor", "remove-duplicate-lines", "sort-lines"],
    faqs: [
      {
        q: "Does it find links without http://?",
        a: "Yes, links that start with www. are found too. Bare domains like example.com without www. are not, to avoid matching file names and sentence endings.",
      },
      {
        q: "What happens to brackets and full stops after a link?",
        a: "They are removed when they belong to the sentence, but kept when they are part of the link itself, as in wiki/Mercury_(planet).",
      },
    ],
  },
  {
    slug: "extract-hashtags",
    title: "Extract Hashtags",
    desc: "Collect every #hashtag from posts, captions and comments.",
    heroDesc:
      "Paste social posts or a caption and get the hashtags as a clean list, in any language. Repeats are merged, and you can copy them space-separated to reuse in your next post.",
    icon: "tag",
    tags: ["hashtags", "extract hashtags", "social media", "instagram", "twitter", "tags"],
    related: ["extract-mentions", "extract-urls", "remove-duplicate-lines", "sort-lines"],
    faqs: [
      {
        q: "Does it work with hashtags in other languages?",
        a: "Yes. Letters from any alphabet count, so #café, #日本 and #москва are all found.",
      },
      {
        q: "Why isn't #42 listed?",
        a: "A # followed only by digits is usually an issue number or a ranking, not a hashtag, so it is skipped. Tags that start with a digit but contain letters, like #2024goals, are kept.",
      },
    ],
  },
  {
    slug: "extract-mentions",
    title: "Extract Mentions",
    desc: "List every @username mentioned in posts or comments.",
    heroDesc:
      "Paste comments, a thread or a caption and get the @usernames in it as a list, with repeats merged. Email addresses are ignored, so only real mentions are collected.",
    icon: "alternate_email",
    tags: ["mentions", "usernames", "handles", "extract", "social media", "twitter", "instagram"],
    related: ["extract-hashtags", "extract-emails", "remove-duplicate-lines", "sort-lines"],
    faqs: [
      {
        q: "Will it pick up email addresses?",
        a: "No. An @ that directly follows letters or numbers, as in an email address, is skipped.",
      },
      {
        q: "Are @Name and @name counted once?",
        a: "Yes. Usernames are not case-sensitive on the major networks, so they are merged and the first spelling is kept.",
      },
    ],
  },
  {
    slug: "extract-numbers",
    title: "Extract Numbers",
    desc: "Pull every number out of text and see their sum, average, min and max.",
    heroDesc:
      "Paste a receipt, report or chat and get each number on its own line, including decimals, negatives and amounts like 1,250.75. The count, sum, average, smallest and largest value are worked out as you paste.",
    icon: "pin",
    tags: ["extract numbers", "find numbers", "sum numbers", "digits", "amounts", "parse"],
    related: ["extract-phone-numbers", "sort-lines", "remove-duplicate-lines", "extract-emails"],
    faqs: [
      {
        q: "Is 2-3 read as a negative number?",
        a: "No. A minus sign only counts when it stands on its own before the digits, as in -50 or “at -4.5”. In 2-3 or 2024-117 the dash is a separator, so you get 2 and 3.",
      },
      {
        q: "How are numbers with commas handled?",
        a: "Thousands separators in groups of three, like 1,250.75, are read as one number. Turn on “Remove thousands separators” to output 1250.75 instead.",
      },
    ],
  },
  {
    slug: "extract-phone-numbers",
    title: "Extract Phone Numbers",
    desc: "Find phone numbers in text, in any common national or international format.",
    heroDesc:
      "Paste an email signature, a contact page or a spreadsheet and get every phone number in it as a list. Numbers written as +44 20 7946 0958, (555) 123-4567 or 555.123.4567 are all found, and dates are left out.",
    icon: "call",
    tags: ["phone numbers", "extract phones", "contact", "telephone", "parse"],
    related: ["extract-emails", "extract-numbers", "extract-urls", "remove-duplicate-lines"],
    faqs: [
      {
        q: "How does it tell a phone number from other numbers?",
        a: "A match needs between 7 and 15 digits, the range phone numbers use worldwide, and it must not look like a date such as 2024-01-15. Long runs of digits with no spaces or + are treated as IDs and skipped.",
      },
      {
        q: "Are the same numbers written differently merged?",
        a: "Yes. +1 555 123 4567 and +1-555-123-4567 have the same digits, so they appear once. Turn on “Digits only” to output every number in the same +15551234567 form.",
      },
    ],
  },
  {
    slug: "slug-generator",
    title: "Slug Generator",
    desc: "Turn titles into clean, lowercase URL slugs.",
    heroDesc:
      "Type or paste a title and get a web-safe slug like “10-tips-for-better-cafe-photos”. Accents are converted to plain letters, punctuation is dropped, and each line becomes its own slug, so you can convert a whole list at once.",
    icon: "link",
    tags: ["slug", "url slug", "permalink", "seo", "slugify", "kebab"],
    popularity: 60,
    related: ["case-converter", "remove-extra-spaces", "trim-whitespace", "extract-urls"],
    faqs: [
      {
        q: "What happens to accented letters?",
        a: "They become their plain version: é becomes e, ü becomes u, and letters like ß, æ and ø become ss, ae and o. That keeps URLs readable and safe everywhere.",
      },
      {
        q: "How does the length limit work?",
        a: "The slug is cut at the last whole word that fits, so you never end up with half a word or a trailing hyphen.",
      },
    ],
  },
  {
    slug: "path-case",
    title: "path/case Converter",
    desc: "Convert text or identifiers to path/case, like user/profile/image.",
    heroDesc:
      "Turn phrases and code identifiers into lowercase words joined by slashes, ready for file paths, route names and storage keys. camelCase, PascalCase, snake_case and spaced text are all split correctly, one line at a time.",
    icon: "folder_open",
    tags: ["path case", "path/case", "case converter", "slash", "routes", "file path"],
    related: ["case-converter", "slug-generator", "trim-whitespace", "remove-extra-spaces"],
    faqs: [
      {
        q: "How are camelCase and acronyms split?",
        a: "A new word starts at each capital after a lowercase letter, and at the last capital of an acronym: userProfileImage becomes user/profile/image and HTMLParser becomes html/parser.",
      },
      {
        q: "Where are the other case styles?",
        a: "The Case Converter handles camelCase, snake_case, kebab-case, CONSTANT_CASE and eight more. This tool adds the path/case style.",
      },
    ],
  },
  {
    slug: "bold-text-generator",
    title: "Bold Text Generator",
    desc: "Make 𝐛𝐨𝐥𝐝 text you can paste into bios, posts and comments.",
    heroDesc:
      "Type normal text and get bold letters that work where formatting doesn't, like Instagram bios, X posts and YouTube comments. Choose serif, sans-serif, italic, script or gothic bold.",
    icon: "format_bold",
    tags: ["bold text", "bold font", "instagram bio", "unicode", "fancy text", "twitter"],
    popularity: 72,
    related: ["italic-text-generator", "cursive-text-generator", "fancy-text-generator", "fancy-to-plain-text"],
    faqs: [
      {
        q: "How can text be bold without formatting?",
        a: "Each letter is replaced by a bold look-alike character from Unicode's mathematical symbols. Because they are characters, not formatting, they stay bold wherever you paste them.",
      },
      {
        q: "Is there any downside?",
        a: "Screen readers may read the letters one by one or skip them, and search engines treat them as symbols. Use bold text for short highlights, not for whole paragraphs or names people search for.",
      },
    ],
  },
  {
    slug: "italic-text-generator",
    title: "Italic Text Generator",
    desc: "Make 𝘪𝘵𝘢𝘭𝘪𝘤 text that stays slanted wherever you paste it.",
    heroDesc:
      "Type normal text and get italic letters for bios, captions and comments on sites that strip formatting. Choose serif or sans-serif italic, plain or bold.",
    icon: "format_italic",
    tags: ["italic text", "italic font", "slanted text", "unicode", "fancy text", "instagram"],
    related: ["bold-text-generator", "cursive-text-generator", "fancy-text-generator", "fancy-to-plain-text"],
    faqs: [
      {
        q: "Why does italic text work on Instagram but formatting doesn't?",
        a: "Instagram and most apps remove formatting, but they keep characters. These are slanted letter characters from Unicode, so they survive copy and paste.",
      },
      {
        q: "Will every letter look right?",
        a: "Yes. A few italic letters, like h, live in a different part of Unicode; they are mapped individually, so you never get an empty box in the middle of a word.",
      },
    ],
  },
  {
    slug: "cursive-text-generator",
    title: "Cursive Text Generator",
    desc: "Turn text into 𝒸𝓊𝓇𝓈𝒾𝓋𝑒 script letters you can paste anywhere.",
    heroDesc:
      "Type normal text and get flowing script letters for names, bios, invitations and captions. Pick light script or bold script; both paste into apps that don't allow fonts.",
    icon: "edit",
    tags: ["cursive text", "script font", "handwriting", "fancy text", "unicode", "calligraphy"],
    related: ["bold-text-generator", "italic-text-generator", "fancy-text-generator", "fancy-to-plain-text"],
    faqs: [
      {
        q: "Is this a real cursive font?",
        a: "No font is installed. Each letter is swapped for a script-style character that is part of Unicode, so it looks cursive on any phone or computer without extra fonts.",
      },
      {
        q: "Do capital letters work?",
        a: "Yes, all 26 capitals and 26 lowercase letters have script versions, including the ones Unicode stores separately such as ℬ, ℰ and ℳ.",
      },
    ],
  },
  {
    slug: "bubble-text",
    title: "Bubble Text",
    desc: "Write in Ⓑⓤⓑⓑⓛⓔ and 🅂🅀🅄🄰🅁🄴🄳 letters for posts and usernames.",
    heroDesc:
      "Type text and get it in circled bubble letters, filled bubbles, squares or brackets. The letters are Unicode characters, so they paste into games, chats, bios and posts.",
    icon: "bubble_chart",
    tags: ["bubble text", "circled letters", "squared letters", "fancy text", "unicode", "usernames"],
    related: ["fancy-text-generator", "bold-text-generator", "small-caps-text", "fancy-to-plain-text"],
    faqs: [
      {
        q: "Why do filled bubbles and squares turn my text into capitals?",
        a: "Unicode only has filled-bubble and square versions of the capital letters A to Z, so lowercase letters use the capital shape. Outline bubbles have both cases.",
      },
      {
        q: "Are numbers supported?",
        a: "Outline and filled bubbles include the digits 0 to 9. Square styles leave numbers as they are.",
      },
    ],
  },
  {
    slug: "small-caps-text",
    title: "Small Caps Text",
    desc: "Convert text to sᴍᴀʟʟ ᴄᴀᴘs letters that paste anywhere.",
    heroDesc:
      "Type text and get it in small capitals, the understated all-caps look used in headings, bios and usernames. It works in apps that don't let you change the font.",
    icon: "text_fields",
    tags: ["small caps", "small capitals", "fancy text", "unicode", "bio", "aesthetic"],
    related: ["bold-text-generator", "bubble-text", "fancy-text-generator", "case-converter"],
    faqs: [
      {
        q: "Why do s and x look like normal lowercase letters?",
        a: "Unicode has no small-capital s or x, so the regular lowercase letters are used. At small sizes they sit at the same height as the other small capitals.",
      },
      {
        q: "Does it keep my capital letters bigger?",
        a: "No. Every letter becomes a small capital so the line has an even height, which is how small caps are normally used.",
      },
    ],
  },
  {
    slug: "strikethrough-text",
    title: "Strikethrough Text",
    desc: "Cross out text with S̶t̶r̶i̶k̶e̶ marks that paste into any app.",
    heroDesc:
      "Type text and get it crossed out, underlined or slashed with combining characters. Use it for old prices, jokes and corrections on platforms that have no strikethrough button.",
    icon: "strikethrough_s",
    tags: ["strikethrough", "cross out", "underline text", "combining characters", "fancy text"],
    related: ["bold-text-generator", "fancy-text-generator", "upside-down-text", "fancy-to-plain-text"],
    faqs: [
      {
        q: "How does strikethrough work without formatting?",
        a: "A combining line character is added after every letter. Your device draws it across the letter, so the line travels with the text when you copy it.",
      },
      {
        q: "Are spaces crossed out too?",
        a: "No. Only visible characters get a line, so words stay separate and the text wraps normally.",
      },
    ],
  },
  {
    slug: "upside-down-text",
    title: "Upside Down Text",
    desc: "Flip text upside down (ʇxǝʇ uʍop ǝpısdn) to paste anywhere.",
    heroDesc:
      "Type a message and get it rotated 180 degrees, letters flipped and order reversed, so it reads correctly when the screen is turned around. Paste it into chats, comments and bios.",
    icon: "flip",
    tags: ["upside down text", "flip text", "rotate text", "reverse text", "fancy text"],
    related: ["reverse-lines", "fancy-text-generator", "fancy-to-plain-text", "strikethrough-text"],
    faqs: [
      {
        q: "Why is the order of the letters reversed?",
        a: "Turning a line of text upside down puts the last letter first. Reversing the order makes it read correctly when someone turns their screen around.",
      },
      {
        q: "Can I turn it back into normal text?",
        a: "Yes. Paste it into Fancy Text to Plain Text and turn on the upside-down option.",
      },
    ],
  },
  {
    slug: "fancy-text-generator",
    title: "Fancy Text Generator",
    desc: "See your text in 30 Unicode styles at once and copy the one you like.",
    heroDesc:
      "Type once and see it in 30 styles: bold, italic, script, gothic, bubbles, squares, small caps, strikethrough, upside down and more. Each style has its own copy button and pastes into bios, posts, games and chats.",
    icon: "auto_awesome",
    tags: ["fancy text", "font generator", "cool text", "unicode fonts", "instagram fonts", "stylish text"],
    popularity: 75,
    related: ["bold-text-generator", "cursive-text-generator", "bubble-text", "fancy-to-plain-text"],
    faqs: [
      {
        q: "Will these styles show up for everyone?",
        a: "Almost always. They are standard Unicode characters supported by current phones and computers. Very old devices may show a few as empty boxes.",
      },
      {
        q: "Can I use fancy text for my username?",
        a: "Many sites allow it, but some only accept plain letters, and people searching for you will type normal letters. For names people need to find, keep a plain version too.",
      },
    ],
  },
  {
    slug: "fancy-to-plain-text",
    title: "Fancy Text to Plain Text",
    desc: "Turn 𝐟𝐚𝐧𝐜𝐲 Unicode letters back into normal, searchable text.",
    heroDesc:
      "Paste text written in bold, italic, script, bubble, wide or small-caps Unicode letters and get ordinary letters back, so you can search it, edit it or make it readable for screen readers. Strikethrough and underline marks are removed too.",
    icon: "format_clear",
    tags: ["fancy text to normal", "unicode to text", "remove fancy font", "plain text", "accessibility"],
    related: ["fancy-text-generator", "bold-text-generator", "whitespace-visualizer", "text-cleaner"],
    faqs: [
      {
        q: "Why convert fancy text back?",
        a: "Styled Unicode letters are not real letters to search engines, spell checkers and screen readers. Converting them back makes the text findable, editable and accessible.",
      },
      {
        q: "Which styles can it undo?",
        a: "Bold, italic, script, gothic, double-struck, monospace, bubbles, squares, wide letters, small caps, superscripts and strikethrough or underline marks. Turn on the upside-down option to flip upside-down text back as well.",
      },
    ],
  },
  {
    slug: "duplicate-word-finder",
    title: "Duplicate Word Finder",
    desc: "Catch accidental doubles like “the the” and see which words you overuse.",
    heroDesc:
      "Paste a draft to find words typed twice in a row, even across a line break or with different capitals, each with its line number. Switch views to see your most repeated words, or get the text back with the doubles removed.",
    icon: "find_replace",
    tags: ["duplicate words", "repeated words", "the the", "proofreading", "overused words", "editing"],
    related: ["repeated-phrase-finder", "word-counter", "find-replace", "text-cleaner"],
    faqs: [
      {
        q: "Does “Growth is growth” count as a double?",
        a: "No. A double is the same word twice in a row with only spaces or a line break between them. Sentences that repeat a word on purpose are not flagged.",
      },
      {
        q: "Why are words like “the” left out of the most-repeated list?",
        a: "Small words appear in every text and would crowd out the words that matter. Turn on “Include small words” to count them too.",
      },
    ],
  },
  {
    slug: "repeated-phrase-finder",
    title: "Repeated Phrase Finder",
    desc: "Find the phrases you use more than once in a piece of writing.",
    heroDesc:
      "Paste an essay, script or article to see which phrases come up again and again, longest and most frequent first. Useful for spotting clichés and tics like “at the end of the day” before you publish.",
    icon: "manage_search",
    tags: ["repeated phrases", "n-grams", "cliches", "proofreading", "writing", "editing"],
    related: ["duplicate-word-finder", "word-counter", "find-replace", "text-diff"],
    faqs: [
      {
        q: "Why isn't “of the” listed even though it repeats?",
        a: "Phrases made only of small words like of, the and in appear in every text, so they are skipped. A phrase needs at least one meaningful word to be listed.",
      },
      {
        q: "Why don't I see every shorter part of a long phrase?",
        a: "When a longer phrase repeats, its parts repeat with it. Parts that never appear on their own are hidden so the list shows each repetition once.",
      },
    ],
  },
  {
    slug: "find-replace",
    title: "Find & Replace",
    desc: "Replace every occurrence of a word or pattern, with optional regex.",
    heroDesc:
      "Paste text, type what to find and what to put instead, and every match is replaced as you type, with a count of how many changed. Match case, whole words or a regular expression with $1 group references.",
    icon: "find_replace",
    tags: ["find and replace", "search replace", "regex replace", "substitute", "bulk edit"],
    popularity: 64,
    related: ["remove-extra-spaces", "duplicate-word-finder", "text-cleaner", "case-converter"],
    faqs: [
      {
        q: "Do special characters like $ or . work in a normal search?",
        a: "Yes. With “Regular expression” off, the search and the replacement are taken literally, so searching for $5.00 finds exactly that text.",
      },
      {
        q: "How do I reuse part of the match in regex mode?",
        a: "Wrap the part in brackets and refer to it as $1, $2 and so on. For example, find (\\w+)@(\\w+) and replace with $2 at $1.",
      },
    ],
  },
  {
    slug: "strip-html-tags",
    title: "Strip HTML Tags",
    desc: "Turn HTML into clean, readable plain text.",
    heroDesc:
      "Paste HTML from a web page, email or CMS and get just the words. Paragraphs and list items keep their line breaks, &amp; and other entities become real characters, and scripts and styles are thrown away.",
    icon: "code_off",
    tags: ["strip html", "remove tags", "html to text", "plain text", "clean html"],
    popularity: 58,
    related: ["html-to-markdown", "text-cleaner", "remove-extra-spaces", "extract-urls"],
    faqs: [
      {
        q: "What happens to links?",
        a: "By default only the link text is kept. Turn on “Keep link addresses in brackets” to get text like “shoes (https://example.com/shoes)”.",
      },
      {
        q: "Is the code inside script and style tags removed too?",
        a: "Yes. Scripts, styles, comments and the page head are removed entirely, so no code ends up in your text.",
      },
    ],
  },
  {
    slug: "smart-quotes",
    title: "Smart Quotes to Straight",
    desc: "Replace curly quotes and apostrophes with plain ' and \" characters.",
    heroDesc:
      "Text copied from Word, Google Docs or a website brings curly “quotes”, ’apostrophes’, long dashes and … characters that break code, CSV files and commands. Paste it here to get plain keyboard characters back.",
    icon: "format_quote",
    tags: ["smart quotes", "curly quotes", "straight quotes", "apostrophe", "word to plain text", "code"],
    related: ["fancy-to-plain-text", "whitespace-visualizer", "text-cleaner", "find-replace"],
    faqs: [
      {
        q: "Why do curly quotes cause problems?",
        a: "Programs, spreadsheets and terminals expect the plain ' and \" characters. A curly quote is a different character, so a command or formula that contains one often fails without an obvious reason.",
      },
      {
        q: "What else gets converted?",
        a: "By default long dashes, the … character and non-breaking spaces are converted too. Each has its own switch if you want to keep them.",
      },
    ],
  },
  {
    slug: "whitespace-visualizer",
    title: "Whitespace Visualizer",
    desc: "See every space, tab, line break and hidden character in your text.",
    heroDesc:
      "Paste text to reveal what you can't see: spaces become ·, tabs →, non-breaking spaces ⍽ and zero-width characters show as labelled tags, with a count of each. Switch to Cleaned text to remove the hidden ones.",
    icon: "visibility",
    tags: ["whitespace", "invisible characters", "zero width space", "tabs", "nbsp", "debug text"],
    related: ["invisible-unicode-character", "unicode-security-inspector", "trim-whitespace", "smart-quotes"],
    faqs: [
      {
        q: "Why would text contain invisible characters?",
        a: "Copying from web pages, PDFs, chat apps and word processors often brings non-breaking spaces, zero-width spaces or a byte order mark. They break searches, code and spreadsheet formulas without being visible.",
      },
      {
        q: "What does Cleaned text change?",
        a: "Zero-width characters, soft hyphens, direction marks and byte order marks are removed, and special spaces become normal spaces. Tabs and line breaks are kept.",
      },
    ],
  },
  {
    slug: "text-cleaner",
    title: "Text Cleaner",
    desc: "Trim, de-duplicate, sort and tidy messy text in one go.",
    heroDesc:
      "Paste a messy list or copied text and clean it with a few switches: trim lines, collapse spaces, drop blank and duplicate lines, remove hidden characters, straighten quotes and sort. All steps run together as you type.",
    icon: "cleaning_services",
    tags: ["clean text", "text cleaner", "tidy", "remove duplicates", "trim", "format list"],
    popularity: 63,
    related: ["remove-duplicate-lines", "remove-empty-lines", "trim-whitespace", "sort-lines"],
    faqs: [
      {
        q: "In what order are the steps applied?",
        a: "Hidden characters and quotes are fixed first, then spaces are trimmed and collapsed, then duplicates are removed, then the list is sorted and blank lines dropped. That way lines that only differed by spacing or hidden characters count as duplicates.",
      },
      {
        q: "Does removing duplicates keep the first copy?",
        a: "Yes. The first time a line appears it stays in place; later identical lines are removed.",
      },
    ],
  },
  {
    slug: "html-to-markdown",
    title: "HTML to Markdown",
    desc: "Convert HTML into clean GitHub-flavoured Markdown.",
    heroDesc:
      "Paste HTML from a web page, CMS or email and get Markdown back, with headings, links, lists, bold and italic, code blocks and tables converted. Scripts, styles, forms and embeds are removed before converting.",
    icon: "markdown",
    tags: ["html to markdown", "convert html", "markdown converter", "gfm", "turndown"],
    popularity: 60,
    related: ["markdown-to-html", "strip-html-tags", "markdown-live-preview", "markdown-formatter"],
    faqs: [
      {
        q: "Are tables supported?",
        a: "Yes. Simple HTML tables become GitHub-flavoured Markdown tables. Tables with merged cells cannot be expressed in Markdown and are kept as text.",
      },
      {
        q: "What happens to scripts and embedded content?",
        a: "Scripts, styles, iframes, forms and media embeds are removed entirely before conversion, so the Markdown contains only your content.",
      },
    ],
  },
  {
    slug: "markdown-to-html",
    title: "Markdown to HTML",
    desc: "Convert Markdown into clean, safe HTML you can paste into any page.",
    heroDesc:
      "Paste Markdown and get the HTML source: headings, links, lists, task lists, tables and code blocks in GitHub-flavoured style. Any raw HTML or script in the Markdown is escaped and unsafe links are neutralised, so the output is safe to publish.",
    icon: "html",
    tags: ["markdown to html", "md to html", "convert markdown", "gfm", "html export"],
    popularity: 62,
    related: ["markdown-live-preview", "html-to-markdown", "markdown-formatter", "markdown-toc"],
    faqs: [
      {
        q: "What happens to HTML written inside my Markdown?",
        a: "It is escaped, so it shows as text instead of running. That prevents scripts or hidden elements from slipping into the output.",
      },
      {
        q: "Which links are blocked?",
        a: "Only web (http/https), email, phone and relative links are kept. Links using javascript:, data: or other schemes are replaced with # because they can run code.",
      },
    ],
  },
  {
    slug: "markdown-toc",
    title: "Markdown TOC Generator",
    desc: "Build a table of contents with GitHub-style anchor links from Markdown headings.",
    heroDesc:
      "Paste a README or document and get a nested table of contents whose links jump to each heading on GitHub, GitLab and most Markdown sites. Headings inside code blocks are ignored and repeated headings get the same -1, -2 suffixes GitHub uses.",
    icon: "toc",
    tags: ["markdown toc", "table of contents", "readme", "github anchors", "headings"],
    related: ["markdown-link-extractor", "markdown-formatter", "markdown-to-html", "markdown-live-preview"],
    faqs: [
      {
        q: "Will the links work on GitHub?",
        a: "Yes. Anchors follow GitHub's rules: lowercase, punctuation removed, spaces turned into hyphens, and a -1, -2 suffix for headings that repeat.",
      },
      {
        q: "Why is my # comment in a code block not included?",
        a: "Lines inside ``` or ~~~ code blocks are code, not headings, so they are skipped.",
      },
    ],
  },
  {
    slug: "markdown-link-extractor",
    title: "Markdown Link Extractor",
    desc: "List every link, image and reference in a Markdown file.",
    heroDesc:
      "Paste a README, blog post or docs page in Markdown and get each link, image and reference definition with its text, URL and line number. Export as a list, plain URLs, CSV or a Markdown table. Links inside code blocks are ignored.",
    icon: "link",
    tags: ["markdown links", "extract links", "readme", "images", "broken links", "audit"],
    related: ["extract-urls", "markdown-toc", "markdown-formatter", "markdown-to-html"],
    faqs: [
      {
        q: "Which kinds of links are found?",
        a: "Inline links like [text](url), images like ![alt](src), reference definitions like [id]: url, and autolinks like <https://example.com>.",
      },
      {
        q: "Why are some links missing?",
        a: "Links inside fenced code blocks or inline `code` are examples, not real links, so they are skipped. Plain URLs typed without brackets are not Markdown links; use Extract URLs for those.",
      },
    ],
  },
  {
    slug: "markdown-formatter",
    title: "Markdown Formatter",
    desc: "Tidy Markdown: consistent headings, bullets, numbering, spacing and tables.",
    heroDesc:
      "Paste a README or notes and get them back with one heading style, consistent bullets, numbered lists in order, even spacing and aligned tables, using the same formatter many open-source projects run. Code blocks are never changed.",
    icon: "format_align_left",
    tags: ["markdown formatter", "prettier", "format markdown", "readme", "lint markdown", "tables"],
    related: ["markdown-toc", "markdown-to-html", "markdown-live-preview", "html-to-markdown"],
    faqs: [
      {
        q: "What does the formatter change?",
        a: "Underlined headings become # headings, bullets within a list share one marker, numbered lists are renumbered, bold and italic use one marker style, blank lines are evened out and table columns are aligned. The words themselves are not changed.",
      },
      {
        q: "Why do some bullets become * instead of -?",
        a: "In Markdown, switching from - to * starts a new list. When your text has two lists next to each other, they keep different markers so they stay two lists instead of being merged.",
      },
      {
        q: "What is “Line wrapping”?",
        a: "“Keep as written” leaves your line breaks alone. “Wrap at width” breaks paragraphs at the chosen width, and “One line per paragraph” joins each paragraph onto a single line, which is easier to diff.",
      },
    ],
  },
  {
    slug: "markdown-diff",
    title: "Markdown Diff",
    desc: "Compare two Markdown documents and see added and removed lines.",
    heroDesc:
      "Paste the old and new version of a README, doc or post to see exactly which lines were added or removed. Format both sides first to ignore style-only changes like * versus - bullets, and copy the result as a ```diff block that shows in colour on GitHub.",
    icon: "difference",
    tags: ["markdown diff", "compare markdown", "readme diff", "changes", "version compare"],
    related: ["text-diff", "markdown-formatter", "diff-checker", "markdown-toc"],
    faqs: [
      {
        q: "What does “Format both first” do?",
        a: "Both documents are run through the Markdown Formatter before comparing, so differences in bullet markers, heading style, spacing or table alignment don't show up as changes. Only real content changes remain.",
      },
      {
        q: "How do I share the result on GitHub?",
        a: "Turn on “Wrap as ```diff block” and paste the output into an issue, pull request or comment. GitHub colours added lines green and removed lines red.",
      },
    ],
  },
];
