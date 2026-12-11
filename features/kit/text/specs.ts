/** Workspace specs for the kit Text tools, keyed by slug. Loaded only on Text tool pages. */
import type { OptionValues, TextResult, TextToolSpec, ToolSpec } from "../types";
import { STYLES, stylesIn, styleById, toPlainText } from "./unicodeStyles";
import { toLines, removeEmptyLines, trimLines, type TrimSide, removeExtraSpaces, reverseText, type ReverseMode, shuffleLines, sortLines, type SortBy, addLineNumbers, removeLineNumbers, extractEmails, type ExtractOptions, extractUrls, extractHashtags, extractMentions, extractNumbers, tidyNumber, extractPhones, slugify, toPathCase, findDoubledWords, removeDoubledWords, wordFrequency, repeatedPhrases, findReplace, stripHtml, straightenQuotes, visualizeWhitespace, cleanInvisibles, cleanText, htmlToMarkdown, markdownToHtml, markdownToc, markdownHeadings, markdownLinks, formatLinks, formatMarkdown, diffTextLines } from "./engines";

/** Shared by the extractor tools: option values → extractor options. */
const extractOpts = (o: OptionValues): ExtractOptions => ({
  unique: Boolean(o.unique),
  sort: Boolean(o.sort),
  separator: o.separator === undefined ? "\n" : String(o.separator),
});

/** Shared by the extractor tools: counts, plus a plain message when nothing is found. */
const extractResult = (r: { items: string[]; total: number; output: string }, noun: string): TextResult => ({
  output: r.output,
  stats: [
    { label: "Found", value: r.total },
    { label: "Unique", value: new Set(r.items).size },
  ],
  note: r.total === 0 ? `No ${noun} found in this text.` : undefined,
});

/** Shared by the Unicode style tools: pick a style from a group, output the styled text line by line. */
const styleSpec = (group: string, sample: string, def: string): TextToolSpec => {
  const styles = stylesIn(group);
  return {
    kind: "text",
    sample,
    options:
      styles.length > 1
        ? [{ id: "style", label: "Style", type: "select", default: def, options: styles.map((x) => ({ value: x.id, label: x.name })) }]
        : [],
    outputLabel: "Styled text (copy and paste anywhere)",
    downloadName: "styled-text.txt",
    run: (input, o) => (styleById(String(o.style ?? def)) ?? styles[0]).apply(input),
  };
};

export const SPECS: Record<string, ToolSpec> = {
  "remove-empty-lines": {
    kind: "text",
    sample: "First line\n\n\nSecond line\n   \nThird line\n\n",
    options: [
      { id: "whitespaceOnly", label: "Count lines with only spaces as empty", type: "toggle", default: true },
      { id: "collapse", label: "Keep one blank line between blocks", type: "toggle", default: false },
    ],
    downloadName: "without-empty-lines.txt",
    run: (input, o) => {
      const r = removeEmptyLines(input, { whitespaceOnly: Boolean(o.whitespaceOnly), collapse: Boolean(o.collapse) });
      return {
        output: r.output,
        stats: [
          { label: "Lines removed", value: r.removed },
          { label: "Lines kept", value: r.kept },
        ],
      };
    },
  },
  "trim-whitespace": {
    kind: "text",
    sample: "   indented line\nline with trailing spaces    \n\t tabbed line\t\nclean line",
    options: [
      {
        id: "side",
        label: "Trim",
        type: "select",
        default: "both",
        options: [
          { value: "both", label: "Both ends" },
          { value: "start", label: "Start of line only" },
          { value: "end", label: "End of line only" },
        ],
      },
    ],
    downloadName: "trimmed.txt",
    run: (input, o) => {
      const r = trimLines(input, o.side as TrimSide);
      return { output: r.output, stats: [{ label: "Lines changed", value: r.changed }] };
    },
  },
  "remove-extra-spaces": {
    kind: "text",
    sample: "This   sentence  has    too many   spaces.\n\tTabs\t\tand  spaces   mixed.  \nNormal line.",
    options: [
      { id: "tabs", label: "Turn tabs into single spaces too", type: "toggle", default: true },
      { id: "trim", label: "Trim the start and end of each line", type: "toggle", default: true },
    ],
    downloadName: "single-spaced.txt",
    run: (input, o) => {
      const r = removeExtraSpaces(input, { tabs: Boolean(o.tabs), trim: Boolean(o.trim) });
      return { output: r.output, stats: [{ label: "Space runs collapsed", value: r.collapsed }] };
    },
  },
  "reverse-lines": {
    kind: "text",
    sample: "First\nSecond\nThird\nFourth",
    options: [
      {
        id: "mode",
        label: "Reverse",
        type: "select",
        default: "lines",
        options: [
          { value: "lines", label: "Order of lines" },
          { value: "words", label: "Words in each line" },
          { value: "characters", label: "Characters in each line" },
        ],
      },
    ],
    downloadName: "reversed.txt",
    run: (input, o) => reverseText(input, o.mode as ReverseMode),
  },
  "shuffle-lines": {
    kind: "text",
    random: true,
    sample: "Alice\nBob\nCharlie\nDiana\nEthan\nFatima",
    options: [{ id: "skipEmpty", label: "Leave out empty lines", type: "toggle", default: true }],
    downloadName: "shuffled.txt",
    run: (input, o) => shuffleLines(input, { skipEmpty: Boolean(o.skipEmpty) }),
  },
  "sort-lines": {
    kind: "text",
    sample: "banana\nApple\nitem 10\ncherry\nitem 2\napple\nDate",
    options: [
      {
        id: "by",
        label: "Sort",
        type: "select",
        default: "alpha",
        options: [
          { value: "alpha", label: "Alphabetical (A–Z)" },
          { value: "natural", label: "Natural (2 before 10)" },
          { value: "length", label: "By length" },
        ],
      },
      { id: "descending", label: "Reverse order (Z–A)", type: "toggle", default: false },
      { id: "caseSensitive", label: "Case sensitive", type: "toggle", default: false },
      { id: "unique", label: "Remove duplicates", type: "toggle", default: false },
      { id: "skipEmpty", label: "Leave out empty lines", type: "toggle", default: true },
    ],
    downloadName: "sorted.txt",
    run: (input, o) => {
      const r = sortLines(input, {
        by: o.by as SortBy,
        descending: Boolean(o.descending),
        caseSensitive: Boolean(o.caseSensitive),
        unique: Boolean(o.unique),
        skipEmpty: Boolean(o.skipEmpty),
      });
      const stats = [{ label: "Lines", value: r.count }];
      if (o.unique) stats.push({ label: "Duplicates removed", value: r.removed });
      return { output: r.output, stats };
    },
  },
  "line-numbers": {
    kind: "text",
    sample: "Preheat the oven\nMix the flour and sugar\n\nAdd the eggs\nBake for 25 minutes",
    options: [
      {
        id: "mode",
        label: "Action",
        type: "select",
        default: "add",
        options: [
          { value: "add", label: "Add numbers" },
          { value: "remove", label: "Remove numbers" },
        ],
      },
      { id: "start", label: "Start at", type: "number", default: 1, step: 1 },
      {
        id: "separator",
        label: "Format",
        type: "select",
        default: ". ",
        options: [
          { value: ". ", label: "1. line" },
          { value: ") ", label: "1) line" },
          { value: ": ", label: "1: line" },
          { value: " | ", label: "1 | line" },
          { value: "\t", label: "1 [tab] line" },
          { value: " ", label: "1 line" },
        ],
      },
      { id: "pad", label: "Pad with zeros (01, 02…)", type: "toggle", default: false },
      { id: "skipEmpty", label: "Don't number blank lines", type: "toggle", default: true },
    ],
    mono: true,
    downloadName: "numbered.txt",
    run: (input, o) => {
      if (o.mode === "remove") {
        const r = removeLineNumbers(input);
        return { output: r.output, stats: [{ label: "Numbers removed", value: r.removed }] };
      }
      return addLineNumbers(input, {
        start: o.start === "" ? 1 : Number(o.start),
        separator: String(o.separator),
        pad: Boolean(o.pad),
        skipEmpty: Boolean(o.skipEmpty),
      });
    },
  },
  "extract-emails": {
    kind: "text",
    sample:
      "Contact sales@example.com or Support@Example.com.\nCC: anna.lee+news@mail.example.co.uk, sales@example.com\nNot an email: name@localhost or @handle",
    options: [
      { id: "unique", label: "Remove duplicates", type: "toggle", default: true },
      { id: "sort", label: "Sort A–Z", type: "toggle", default: false },
      {
        id: "separator",
        label: "Put each result",
        type: "select",
        default: "\n",
        options: [
          { value: "\n", label: "On its own line" },
          { value: ", ", label: "Comma separated" },
          { value: "; ", label: "Semicolon separated" },
        ],
      },
    ],
    outputLabel: "Email addresses",
    downloadName: "emails.txt",
    run: (input, o) => extractResult(extractEmails(input, extractOpts(o)), "email addresses"),
  },
  "extract-urls": {
    kind: "text",
    sample:
      "Read https://example.com/guide?step=2. Also see (www.example.org/about) and\nhttps://en.wikipedia.org/wiki/Mercury_(planet), plus https://example.com/guide?step=2 again.",
    options: [
      { id: "unique", label: "Remove duplicates", type: "toggle", default: true },
      { id: "domainsOnly", label: "Only the domain", type: "toggle", default: false },
      { id: "sort", label: "Sort A–Z", type: "toggle", default: false },
      {
        id: "separator",
        label: "Put each result",
        type: "select",
        default: "\n",
        options: [
          { value: "\n", label: "On its own line" },
          { value: ", ", label: "Comma separated" },
        ],
      },
    ],
    outputLabel: "Links",
    downloadName: "links.txt",
    run: (input, o) =>
      extractResult(extractUrls(input, { ...extractOpts(o), domainsOnly: Boolean(o.domainsOnly) }), "links"),
  },
  "extract-hashtags": {
    kind: "text",
    sample:
      "Sunset over the bay 🌅 #travel #Photography #travel\nCafé day #café #日本 #2024goals — see example.com/page#section and issue #42",
    options: [
      { id: "unique", label: "Remove duplicates", type: "toggle", default: true },
      { id: "ignoreCase", label: "Treat #Tag and #tag as the same", type: "toggle", default: true },
      { id: "stripSymbol", label: "Drop the # sign", type: "toggle", default: false },
      { id: "sort", label: "Sort A–Z", type: "toggle", default: false },
      {
        id: "separator",
        label: "Put each result",
        type: "select",
        default: "\n",
        options: [
          { value: "\n", label: "On its own line" },
          { value: " ", label: "Space separated" },
          { value: ", ", label: "Comma separated" },
        ],
      },
    ],
    outputLabel: "Hashtags",
    downloadName: "hashtags.txt",
    run: (input, o) =>
      extractResult(
        extractHashtags(input, {
          ...extractOpts(o),
          ignoreCase: Boolean(o.ignoreCase),
          stripSymbol: Boolean(o.stripSymbol),
        }),
        "hashtags"
      ),
  },
  "extract-mentions": {
    kind: "text",
    sample:
      "Thanks @maria_designs and @Studio.North for the shoot!\ncc @maria_designs @dev.team. Reach us at hello@example.com",
    options: [
      { id: "unique", label: "Remove duplicates", type: "toggle", default: true },
      { id: "stripSymbol", label: "Drop the @ sign", type: "toggle", default: false },
      { id: "sort", label: "Sort A–Z", type: "toggle", default: false },
      {
        id: "separator",
        label: "Put each result",
        type: "select",
        default: "\n",
        options: [
          { value: "\n", label: "On its own line" },
          { value: " ", label: "Space separated" },
          { value: ", ", label: "Comma separated" },
        ],
      },
    ],
    outputLabel: "Mentions",
    downloadName: "mentions.txt",
    run: (input, o) =>
      extractResult(extractMentions(input, { ...extractOpts(o), stripSymbol: Boolean(o.stripSymbol) }), "mentions"),
  },
  "extract-numbers": {
    kind: "text",
    sample:
      "Invoice 2024-117: 3 chairs at 1,250.75 each, discount -50, shipping 19.99.\nTemperature dropped to -4.5 degrees; room 12B has 2 desks.",
    options: [
      { id: "unique", label: "Remove duplicates", type: "toggle", default: false },
      { id: "plain", label: "Remove thousands separators", type: "toggle", default: false },
      { id: "sort", label: "Sort (smallest first)", type: "toggle", default: false },
      {
        id: "separator",
        label: "Put each result",
        type: "select",
        default: "\n",
        options: [
          { value: "\n", label: "On its own line" },
          { value: ", ", label: "Comma separated" },
          { value: " ", label: "Space separated" },
        ],
      },
    ],
    outputLabel: "Numbers",
    downloadName: "numbers.txt",
    run: (input, o) => {
      const r = extractNumbers(input, {
        unique: Boolean(o.unique),
        plain: Boolean(o.plain),
        separator: String(o.separator),
      });
      let items = r.items;
      if (o.sort) items = [...items].sort((a, b) => Number(a.replace(/,/g, "")) - Number(b.replace(/,/g, "")));
      return {
        output: items.join(String(o.separator)),
        stats: [
          { label: "Count", value: r.values.length },
          { label: "Sum", value: tidyNumber(r.sum) },
          { label: "Average", value: tidyNumber(r.average, 4) },
          { label: "Min", value: tidyNumber(r.min) },
          { label: "Max", value: tidyNumber(r.max) },
        ],
        note: r.total === 0 ? "No numbers found in this text." : undefined,
      };
    },
  },
  "extract-phone-numbers": {
    kind: "text",
    sample:
      "Call +1 (555) 123-4567 or 555.123.4567. London office: +44 20 7946 0958.\nIndia: +91 98765 43210. Order 20240115, meeting on 2024-01-15, room 12.",
    options: [
      { id: "unique", label: "Remove duplicates", type: "toggle", default: true },
      { id: "normalize", label: "Digits only (+15551234567)", type: "toggle", default: false },
      { id: "sort", label: "Sort", type: "toggle", default: false },
      {
        id: "separator",
        label: "Put each result",
        type: "select",
        default: "\n",
        options: [
          { value: "\n", label: "On its own line" },
          { value: ", ", label: "Comma separated" },
        ],
      },
    ],
    outputLabel: "Phone numbers",
    downloadName: "phone-numbers.txt",
    run: (input, o) =>
      extractResult(extractPhones(input, { ...extractOpts(o), normalize: Boolean(o.normalize) }), "phone numbers"),
  },
  "slug-generator": {
    kind: "text",
    sample: "10 Tips for Better Café Photos & Videos!\nWhat’s New in Straße 2.0?\nThe Ultimate Guide to Ørsted's Wind Farms",
    inputLabel: "Titles, one per line",
    options: [
      {
        id: "separator",
        label: "Separator",
        type: "select",
        default: "-",
        options: [
          { value: "-", label: "Hyphen (my-post)" },
          { value: "_", label: "Underscore (my_post)" },
        ],
      },
      { id: "lowercase", label: "Lowercase", type: "toggle", default: true },
      { id: "dropStopWords", label: "Drop small words (a, the, of…)", type: "toggle", default: false },
      { id: "maxLength", label: "Max length (0 = no limit)", type: "number", default: 0, min: 0, step: 5 },
    ],
    outputLabel: "Slugs",
    mono: true,
    downloadName: "slugs.txt",
    run: (input, o) =>
      toLines(input)
        .map((line) =>
          slugify(line, {
            separator: o.separator as "-" | "_",
            lowercase: Boolean(o.lowercase),
            dropStopWords: Boolean(o.dropStopWords),
            maxLength: Number(o.maxLength) || 0,
          })
        )
        .join("\n"),
  },
  "path-case": {
    kind: "text",
    sample: "User Profile Image\nuserProfileImage\nHTMLParser settings_page\nAPI v2 Response-Codes",
    options: [
      {
        id: "separator",
        label: "Separator",
        type: "select",
        default: "/",
        options: [
          { value: "/", label: "Slash (a/b/c)" },
          { value: "\\", label: "Backslash (a\\b\\c)" },
        ],
      },
    ],
    mono: true,
    downloadName: "path-case.txt",
    run: (input, o) => toPathCase(input, String(o.separator)),
  },
  "bold-text-generator": styleSpec("bold", "Bold Text for your bio 2025", "bold"),
  "italic-text-generator": styleSpec("italic", "Italic text that stays slanted everywhere", "italic"),
  "cursive-text-generator": styleSpec("cursive", "Hello from my little bakery", "script"),
  "bubble-text": styleSpec("bubble", "Bubble letters 123", "circled"),
  "small-caps-text": styleSpec("smallcaps", "Small Caps Look Elegant In Bios", "smallCaps"),
  "strikethrough-text": styleSpec("strike", "This price is gone", "strike"),
  "upside-down-text": styleSpec("flip", "Turn your phone around!", "upsideDown"),
  "fancy-text-generator": {
    kind: "text",
    sample: "Fancy Text 2025",
    outputLabel: "All styles",
    downloadName: "fancy-text.txt",
    run: (input) => {
      const items = STYLES.map((s) => ({ label: s.name, value: s.apply(input) }));
      return { output: items.map((i) => `${i.label}: ${i.value}`).join("\n"), items };
    },
  },
  "fancy-to-plain-text": {
    kind: "text",
    sample: "𝐁𝐨𝐥𝐝 𝘪𝘵𝘢𝘭𝘪𝘤 𝒮𝒸𝓇𝒾𝓅𝓉 Ⓑⓤⓑⓑⓛⓔ ꜱᴍᴀʟʟ ᴄᴀᴘꜱ S̶t̶r̶i̶k̶e̶ Ｗｉｄｅ",
    options: [{ id: "unflip", label: "Also turn upside-down text back", type: "toggle", default: false }],
    outputLabel: "Plain text",
    downloadName: "plain-text.txt",
    run: (input, o) => toPlainText(input, { unflip: Boolean(o.unflip) }),
  },
  "duplicate-word-finder": {
    kind: "text",
    sample:
      "The the report was really really good. We think the\nthe results show really strong growth, and the team is proud.\nGrowth is growth.",
    options: [
      {
        id: "mode",
        label: "Show",
        type: "select",
        default: "doubles",
        options: [
          { value: "doubles", label: "Accidental doubles (the the)" },
          { value: "overused", label: "Most repeated words" },
          { value: "fix", label: "Text with doubles removed" },
        ],
      },
      { id: "includeFiller", label: "Include small words (the, and, is…)", type: "toggle", default: false },
      { id: "minCount", label: "Repeated at least", type: "number", default: 2, min: 2, step: 1 },
    ],
    downloadName: "duplicate-words.txt",
    run: (input, o) => {
      const doubles = findDoubledWords(input);
      if (o.mode === "fix") {
        return { output: removeDoubledWords(input), stats: [{ label: "Doubles removed", value: doubles.length }] };
      }
      if (o.mode === "overused") {
        const freq = wordFrequency(input, { includeFiller: Boolean(o.includeFiller), minCount: Number(o.minCount) || 2 });
        return {
          output: freq.map(([w, n]) => `${w} — ${n}×`).join("\n"),
          stats: [{ label: "Repeated words", value: freq.length }],
          note: freq.length ? undefined : "No word is repeated that often.",
        };
      }
      return {
        output: doubles.map((d) => `“${d.word} ${d.word}” on line ${d.line}`).join("\n"),
        stats: [{ label: "Accidental doubles", value: doubles.length }],
        note: doubles.length ? undefined : "No accidental doubles found.",
      };
    },
  },
  "repeated-phrase-finder": {
    kind: "text",
    sample:
      "At the end of the day, we need to move the needle. At the end of the day, customers want value.\nWe need to move the needle on retention and we need to listen to customers.",
    options: [
      { id: "minWords", label: "Shortest phrase (words)", type: "number", default: 2, min: 2, max: 10, step: 1 },
      { id: "maxWords", label: "Longest phrase (words)", type: "number", default: 6, min: 2, max: 12, step: 1 },
      { id: "minCount", label: "Used at least", type: "number", default: 2, min: 2, step: 1 },
    ],
    outputLabel: "Repeated phrases",
    downloadName: "repeated-phrases.txt",
    run: (input, o) => {
      const r = repeatedPhrases(input, {
        minWords: Number(o.minWords) || 2,
        maxWords: Number(o.maxWords) || 6,
        minCount: Number(o.minCount) || 2,
      });
      return {
        output: r.map((p) => `“${p.phrase}” — ${p.count}×`).join("\n"),
        stats: [{ label: "Repeated phrases", value: r.length }],
        note: r.length ? undefined : "No phrase is repeated with these settings.",
      };
    },
  },
  "find-replace": {
    kind: "text",
    sample: "Order #1024 costs $5.00. Order #1025 costs $7.50.\nCall us about any order.",
    options: [
      { id: "find", label: "Find", type: "text", default: "order", placeholder: "Text to find" },
      { id: "replace", label: "Replace with", type: "text", default: "purchase", placeholder: "Replacement" },
      { id: "caseSensitive", label: "Match case", type: "toggle", default: false },
      { id: "wholeWord", label: "Whole words only", type: "toggle", default: false },
      { id: "regex", label: "Regular expression", type: "toggle", default: false },
    ],
    downloadName: "replaced.txt",
    run: (input, o) => {
      const r = findReplace(input, {
        find: String(o.find ?? ""),
        replace: String(o.replace ?? ""),
        regex: Boolean(o.regex),
        caseSensitive: Boolean(o.caseSensitive),
        wholeWord: Boolean(o.wholeWord),
      });
      if (r.error) return { output: input, note: r.error, error: true };
      return {
        output: r.output,
        stats: [{ label: "Replacements", value: r.count }],
        note: o.find && r.count === 0 ? "No matches for that search." : undefined,
      };
    },
  },
  "strip-html-tags": {
    kind: "text",
    sample:
      '<h1>Spring&nbsp;Sale</h1>\n<p>Save <strong>20%</strong> on <a href="https://example.com/shoes">shoes</a> &amp; bags.</p>\n<ul><li>Free returns</li><li>Ships in 2&ndash;3 days</li></ul>\n<script>track("view")</script><!-- banner -->',
    inputLabel: "HTML",
    options: [{ id: "keepLinks", label: "Keep link addresses in brackets", type: "toggle", default: false }],
    outputLabel: "Plain text",
    downloadName: "plain-text.txt",
    run: (input, o) => stripHtml(input, { keepLinks: Boolean(o.keepLinks) }),
  },
  "smart-quotes": {
    kind: "text",
    sample: "“It’s ready,” she said — the ‘final’ draft… costs 5\u00a0€ – not €10.\nHe’s 6′2″ tall; « bonjour ».",
    options: [
      { id: "dashes", label: "Dashes to - and --", type: "toggle", default: true },
      { id: "ellipsis", label: "… to ...", type: "toggle", default: true },
      { id: "spaces", label: "Non-breaking spaces to normal spaces", type: "toggle", default: true },
      { id: "guillemets", label: "« » to \"", type: "toggle", default: false },
    ],
    downloadName: "straight-quotes.txt",
    run: (input, o) => {
      const r = straightenQuotes(input, {
        dashes: Boolean(o.dashes),
        ellipsis: Boolean(o.ellipsis),
        spaces: Boolean(o.spaces),
        guillemets: Boolean(o.guillemets),
      });
      return { output: r.output, stats: [{ label: "Characters replaced", value: r.count }] };
    },
  },
  "whitespace-visualizer": {
    kind: "text",
    sample: "Price:\u00a0€10\tper item  \nhidden\u200bword and soft\u00adhyphen\r\n\ufeffBOM at start",
    options: [
      {
        id: "mode",
        label: "Show",
        type: "select",
        default: "show",
        options: [
          { value: "show", label: "Visible symbols" },
          { value: "clean", label: "Cleaned text" },
        ],
      },
      { id: "showSpaces", label: "Mark normal spaces (·)", type: "toggle", default: true },
      { id: "showLineEnds", label: "Mark line ends (¶)", type: "toggle", default: true },
    ],
    mono: true,
    downloadName: "whitespace.txt",
    run: (input, o) => {
      if (o.mode === "clean") {
        const r = cleanInvisibles(input);
        return { output: r.output, stats: [{ label: "Characters fixed", value: r.removed }] };
      }
      const r = visualizeWhitespace(input, { showSpaces: Boolean(o.showSpaces), showLineEnds: Boolean(o.showLineEnds) });
      return { output: r.output, stats: r.counts.map(([label, value]) => ({ label, value })) };
    },
  },
  "text-cleaner": {
    kind: "text",
    sample:
      "  apples   and  pears  \n\n“Bananas”\u200b\napples   and  pears\n\n\n  cherries\t\t  \nbananas",
    options: [
      { id: "trim", label: "Trim each line", type: "toggle", default: true },
      { id: "spaces", label: "Collapse repeated spaces", type: "toggle", default: true },
      { id: "emptyLines", label: "Remove empty lines", type: "toggle", default: true },
      { id: "dedupe", label: "Remove duplicate lines", type: "toggle", default: true },
      { id: "invisibles", label: "Remove hidden characters", type: "toggle", default: true },
      { id: "quotes", label: "Straighten curly quotes", type: "toggle", default: false },
      { id: "sort", label: "Sort A–Z", type: "toggle", default: false },
    ],
    downloadName: "cleaned.txt",
    run: (input, o) => {
      const r = cleanText(input, {
        trim: Boolean(o.trim),
        spaces: Boolean(o.spaces),
        emptyLines: Boolean(o.emptyLines),
        dedupe: Boolean(o.dedupe),
        invisibles: Boolean(o.invisibles),
        quotes: Boolean(o.quotes),
        sort: Boolean(o.sort),
      });
      return {
        output: r.output,
        stats: [
          { label: "Lines before", value: r.linesBefore },
          { label: "Lines after", value: r.linesAfter },
        ],
      };
    },
  },
  "html-to-markdown": {
    kind: "text",
    sample:
      '<h2>Release notes</h2>\n<p>Version <strong>2.1</strong> adds <em>dark mode</em> and fixes <a href="https://example.com/issues/42">issue 42</a>.</p>\n<ul><li>Faster search</li><li><del>Old export</del> New export</li></ul>\n<table><tr><th>Plan</th><th>Price</th></tr><tr><td>Free</td><td>$0</td></tr></table>\n<pre><code>npm install app</code></pre>\n<script>alert("x")</script>',
    inputLabel: "HTML",
    options: [
      {
        id: "headingStyle",
        label: "Headings",
        type: "select",
        default: "atx",
        options: [
          { value: "atx", label: "# Heading" },
          { value: "setext", label: "Underlined (=== / ---)" },
        ],
      },
      {
        id: "bullet",
        label: "Bullets",
        type: "select",
        default: "-",
        options: [
          { value: "-", label: "- item" },
          { value: "*", label: "* item" },
          { value: "+", label: "+ item" },
        ],
      },
    ],
    outputLabel: "Markdown",
    mono: true,
    downloadName: "converted.md",
    run: (input, o) =>
      htmlToMarkdown(input, {
        headingStyle: o.headingStyle as "atx" | "setext",
        bullet: o.bullet as "-" | "*" | "+",
      }),
  },
  "markdown-to-html": {
    kind: "text",
    sample:
      "# Weekly update\n\nShipped **dark mode** and *faster search*. See [the changelog](https://example.com/changelog).\n\n- [x] Export to CSV\n- [ ] Team invites\n\n| Metric | Value |\n|---|---|\n| Signups | 1,204 |\n\n```js\nconsole.log(\"hi\");\n```\n\n<script>alert('blocked')</script>\n[bad link](javascript:alert(1))",
    inputLabel: "Markdown",
    options: [{ id: "breaks", label: "Treat single line breaks as <br>", type: "toggle", default: false }],
    outputLabel: "HTML",
    mono: true,
    downloadName: "converted.html",
    run: (input, o) => markdownToHtml(input, { breaks: Boolean(o.breaks) }),
  },
  "markdown-toc": {
    kind: "text",
    sample:
      "# Project Atlas\n\n## Getting started\n### Install\n```bash\n# this is a comment, not a heading\nnpm install atlas\n```\n### Configure `atlas.json`\n## FAQ\n## Getting started\n### What's new in v2.0?",
    inputLabel: "Markdown",
    options: [
      { id: "minLevel", label: "From heading level", type: "number", default: 2, min: 1, max: 6, step: 1 },
      { id: "maxLevel", label: "To heading level", type: "number", default: 3, min: 1, max: 6, step: 1 },
      {
        id: "style",
        label: "List style",
        type: "select",
        default: "-",
        options: [
          { value: "-", label: "- bullets" },
          { value: "*", label: "* bullets" },
          { value: "ordered", label: "1. numbered" },
        ],
      },
    ],
    outputLabel: "Table of contents",
    mono: true,
    downloadName: "toc.md",
    run: (input, o) => {
      const toc = markdownToc(input, {
        minLevel: Number(o.minLevel) || 1,
        maxLevel: Number(o.maxLevel) || 6,
        ordered: o.style === "ordered",
        bullet: o.style === "ordered" ? "-" : String(o.style),
      });
      return {
        output: toc,
        stats: [{ label: "Headings found", value: markdownHeadings(input).length }],
        note: toc ? undefined : "No headings in this range. Headings start with # at the beginning of a line.",
      };
    },
  },
  "markdown-link-extractor": {
    kind: "text",
    sample:
      "# Docs\nRead the [setup guide](https://example.com/setup \"Setup\") and the [API][api].\n![Architecture diagram](images/arch.png)\nQuestions? <mailto:help@example.com>\n\n```md\n[not a link](https://ignored.example)\n```\n\n[api]: https://example.com/api",
    inputLabel: "Markdown",
    options: [
      {
        id: "kind",
        label: "Show",
        type: "select",
        default: "all",
        options: [
          { value: "all", label: "Everything" },
          { value: "link", label: "Links only" },
          { value: "image", label: "Images only" },
          { value: "reference", label: "Reference definitions" },
        ],
      },
      {
        id: "format",
        label: "Output",
        type: "select",
        default: "list",
        options: [
          { value: "list", label: "Readable list" },
          { value: "urls", label: "URLs only" },
          { value: "csv", label: "CSV" },
          { value: "table", label: "Markdown table" },
        ],
      },
      { id: "unique", label: "Remove duplicate URLs", type: "toggle", default: false },
    ],
    outputLabel: "Links",
    mono: true,
    downloadName: "markdown-links.txt",
    run: (input, o) => {
      let links = markdownLinks(input);
      if (o.kind !== "all") links = links.filter((l) => (o.kind === "link" ? l.kind === "link" || l.kind === "autolink" : l.kind === o.kind));
      if (o.unique) {
        const seen = new Set<string>();
        links = links.filter((l) => (seen.has(l.url) ? false : (seen.add(l.url), true)));
      }
      return {
        output: formatLinks(links, o.format as "list" | "csv" | "table" | "urls"),
        stats: [
          { label: "Links", value: links.filter((l) => l.kind === "link" || l.kind === "autolink").length },
          { label: "Images", value: links.filter((l) => l.kind === "image").length },
          { label: "References", value: links.filter((l) => l.kind === "reference").length },
        ],
        note: links.length ? undefined : "No links found.",
      };
    },
  },
  "markdown-formatter": {
    kind: "text",
    sample:
      "Project   Notes\n===\n\n*  first item\n*   second item\n* third item\n\n3. step three\n7. step four\n\nSome __bold__ and *italic* text.\n|Name|Role|\n|-|-|\n|Ana|Design|\n|Bo|Engineering|\n\n```js\nconst   keep =    'exactly as written';\n```",
    inputLabel: "Markdown",
    options: [
      {
        id: "proseWrap",
        label: "Line wrapping",
        type: "select",
        default: "preserve",
        options: [
          { value: "preserve", label: "Keep as written" },
          { value: "always", label: "Wrap at width" },
          { value: "never", label: "One line per paragraph" },
        ],
      },
      { id: "printWidth", label: "Width", type: "number", default: 80, min: 20, max: 200, step: 10 },
    ],
    outputLabel: "Formatted Markdown",
    mono: true,
    downloadName: "formatted.md",
    run: (input, o) =>
      formatMarkdown(input, {
        proseWrap: o.proseWrap as "preserve" | "always" | "never",
        printWidth: Number(o.printWidth) || 80,
      }),
  },
  "markdown-diff": {
    kind: "text",
    sample: "# Setup\n\n* Install Node 18\n* Run `npm install`\n\n## Usage\nStart with `npm start`.",
    inputLabel: "Original Markdown",
    second: {
      label: "Changed Markdown",
      sample: "# Setup\n\n- Install Node 20\n- Run `npm install`\n\n## Usage\n\nStart with `npm run dev`.\n\n## License\nMIT",
    },
    options: [
      { id: "normalize", label: "Format both first (ignore style-only changes)", type: "toggle", default: true },
      { id: "ignoreWhitespace", label: "Ignore whitespace", type: "toggle", default: false },
      { id: "onlyChanges", label: "Show only changes (with 2 lines of context)", type: "toggle", default: false },
      { id: "fenced", label: "Wrap as ```diff block for GitHub", type: "toggle", default: false },
    ],
    outputLabel: "Differences",
    mono: true,
    downloadName: "markdown.diff",
    run: async (input, o, second) => {
      const a = o.normalize ? await formatMarkdown(input) : input;
      const b = o.normalize ? await formatMarkdown(second) : second;
      const r = diffTextLines(a, b, { ignoreWhitespace: Boolean(o.ignoreWhitespace), context: o.onlyChanges ? 2 : undefined });
      const same = r.added === 0 && r.removed === 0;
      return {
        output: o.fenced && !same ? "```diff\n" + r.output + "\n```" : r.output,
        stats: [
          { label: "Lines added", value: r.added },
          { label: "Lines removed", value: r.removed },
          { label: "Unchanged", value: r.unchanged },
        ],
        note: same ? "The two documents are the same." : undefined,
      };
    },
  },
};
