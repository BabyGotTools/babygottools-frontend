"use client";

import type { Stat, TextResult, ToolSpec } from "../types";
import { THREAD_PLATFORMS, formatCaption, graphemeCount, makeHashtags, splitThread, type CaptionOptions, type Numbering, type TagCase, type ThreadPlatform } from "./text";

const component = (name: string): ToolSpec => ({ kind: "component", component: name });

export const SPECS: Record<string, ToolSpec> = {
  /* ------------------------------------- text ------------------------------------- */
  "caption-formatter": {
    kind: "text",
    sample:
      "Sunday reset routine ☀️   \n\n\n\nStep 1: make the bed #morning\nStep 2: ten minutes outside #Morning #wellness\n\nWhat's yours? Tell me below 👇\n\n#selfcare #routine #wellness",
    inputLabel: "Caption",
    outputLabel: "Ready to paste",
    downloadName: "caption.txt",
    options: [
      {
        id: "filler",
        label: "Empty lines",
        type: "select",
        default: "invisible",
        options: [
          { value: "invisible", label: "Keep with an invisible character" },
          { value: "dot", label: "Keep with a dot" },
          { value: "none", label: "Leave empty" },
        ],
      },
      { id: "collapse", label: "Squash several empty lines into one", type: "toggle", default: true },
      {
        id: "hashtags",
        label: "Hashtags",
        type: "select",
        default: "end",
        options: [
          { value: "end", label: "Move to the end" },
          { value: "separate", label: "Separate, for a first comment" },
          { value: "keep", label: "Leave where they are" },
          { value: "remove", label: "Remove" },
        ],
      },
      { id: "dedupe", label: "Remove repeated hashtags", type: "toggle", default: true },
    ],
    run: (input, o): TextResult => {
      if (!input.trim()) return { output: "" };
      const r = formatCaption(input, o as unknown as CaptionOptions);
      const stats: Stat[] = [
        { label: "Characters", value: graphemeCount(r.caption) },
        { label: "Hashtags", value: r.hashtagCount },
        { label: "Lines", value: r.caption.split("\n").length },
      ];
      const notes: string[] = [];
      if (r.hashtagCount > 30) notes.push(`Instagram allows 30 hashtags; this has ${r.hashtagCount}.`);
      if (graphemeCount(r.caption) > 2200) notes.push("Instagram captions are limited to 2,200 characters.");
      if (o.hashtags === "separate" && r.tags.length) {
        const tags = r.tags.join(" ");
        return {
          output: `${r.caption}\n\n${tags}`,
          stats,
          note: notes.join(" ") || undefined,
          items: [
            { label: "Caption", value: r.caption },
            { label: "First comment", value: tags },
          ],
        };
      }
      return { output: r.caption, stats, note: notes.join(" ") || undefined };
    },
  },

  "hashtag-formatter": {
    kind: "text",
    sample: "summer road trip, national parks\ntravel photography, Golden hour, iPhone photography, 2026\ncamping, travel photography",
    inputLabel: "Words or phrases",
    placeholder: "One per line or separated by commas",
    outputLabel: "Hashtags",
    downloadName: "hashtags.txt",
    options: [
      {
        id: "style",
        label: "Style",
        type: "select",
        default: "camel",
        options: [
          { value: "camel", label: "#CamelCase (easier to read)" },
          { value: "lower", label: "#lowercase" },
          { value: "asis", label: "#AsTyped" },
        ],
      },
      {
        id: "split",
        label: "Each hashtag is",
        type: "select",
        default: "phrases",
        options: [
          { value: "phrases", label: "A line or comma-separated phrase" },
          { value: "words", label: "A single word" },
        ],
      },
      { id: "max", label: "At most (0 = no limit)", type: "number", default: 30, min: 0, max: 100 },
      {
        id: "sep",
        label: "Put them",
        type: "select",
        default: " ",
        options: [
          { value: " ", label: "On one line" },
          { value: "\n", label: "One per line" },
        ],
      },
    ],
    run: (input, o): TextResult => {
      if (!input.trim()) return { output: "" };
      const r = makeHashtags(input, { style: o.style as TagCase, split: o.split as "phrases" | "words", max: Number(o.max) || 0 });
      const notes: string[] = [];
      if (r.over.length) notes.push(`${r.over.length} more left out to stay within ${Number(o.max)}.`);
      if (r.skipped.length) notes.push(`Skipped ${r.skipped.map((s) => `“${s}”`).join(", ")}: a hashtag needs at least one letter.`);
      return {
        output: r.tags.join(String(o.sep)),
        stats: [{ label: "Hashtags", value: r.tags.length }],
        note: notes.join(" ") || (r.tags.length ? undefined : "No hashtags could be made from this text."),
      };
    },
  },

  "thread-splitter": {
    kind: "text",
    sample:
      "I spent a year rebuilding our onboarding. Here's what changed our activation rate from 21% to 38%.\n\nFirst, we cut the sign-up form from nine fields to two. Every field we removed lifted completion. Nobody missed the job title field.\n\nSecond, we stopped showing an empty dashboard. New users now start with a sample project they can edit or delete, so the first screen already shows what the product does.\n\nThird, we moved the tour into the product itself. Instead of six popups, each feature explains itself the first time you use it.\n\nThe lesson: remove steps before you add help. Full write-up: https://example.com/blog/onboarding",
    inputLabel: "Long text",
    outputLabel: "Posts",
    downloadName: "thread.txt",
    options: [
      {
        id: "platform",
        label: "Platform",
        type: "select",
        default: "x",
        options: (Object.keys(THREAD_PLATFORMS) as ThreadPlatform[]).map((value) => ({ value, label: THREAD_PLATFORMS[value].label })),
      },
      {
        id: "numbering",
        label: "Numbering",
        type: "select",
        default: "slash",
        options: [
          { value: "slash", label: "1/5 at the end" },
          { value: "paren", label: "(1/5) at the end" },
          { value: "thread", label: "🧵 1/, 2/ … at the end" },
          { value: "none", label: "No numbers" },
        ],
      },
      { id: "paragraphs", label: "Start a new post at each paragraph", type: "toggle", default: true },
      { id: "limit", label: "Custom limit (0 = platform's)", type: "number", default: 0, min: 0, max: 25000 },
    ],
    run: (input, o): TextResult => {
      if (!input.trim()) return { output: "" };
      const r = splitThread(input, {
        platform: o.platform as ThreadPlatform,
        numbering: o.numbering as Numbering,
        paragraphs: Boolean(o.paragraphs),
        limit: Number(o.limit) || 0,
      });
      const over = r.posts.filter((p) => p.length > r.max).length;
      return {
        output: r.posts.map((p) => p.text).join("\n\n---\n\n"),
        stats: [
          { label: "Posts", value: r.posts.length },
          { label: "Longest", value: `${Math.max(0, ...r.posts.map((p) => p.length))} / ${r.max}` },
        ],
        note: over ? "A post is still over the limit; check the limit you set." : undefined,
        error: over > 0,
        items: r.posts.map((p, i) => ({ label: `Post ${i + 1} · ${p.length}/${r.max}`, value: p.text })),
      };
    },
  },

  "social-character-counter": component("SocialCharacterCounter"),

  /* ------------------------------------- images ------------------------------------- */
  "social-image-maker": component("SocialImageMaker"),
  "instagram-post-image": component("InstagramPost"),
  "instagram-story-image": component("InstagramStory"),
  "linkedin-banner-image": component("LinkedInBanner"),
  "linkedin-post-image": component("LinkedInPost"),
  "og-image-maker": component("OgImage"),
  "x-header-image": component("XHeader"),
  "x-post-image": component("XPost"),
  "youtube-banner-image": component("YouTubeBanner"),
  "youtube-thumbnail-image": component("YouTubeThumbnail"),
  "social-image-resizer": component("SocialImageResizer"),
  "profile-picture-maker": component("ProfilePictureMaker"),
};
