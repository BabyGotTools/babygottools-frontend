/** Social tools with their own interface: the image editor (a wrapper per platform), resizer, avatar maker and counter. */
import type { ComponentType } from "react";

const maker = (name: keyof typeof import("./components/ImageMaker")) => () =>
  import("./components/ImageMaker").then((m) => ({ default: m[name] as ComponentType }));

export const COMPONENTS: Record<string, () => Promise<{ default: ComponentType }>> = {
  SocialImageMaker: maker("SocialImageMaker"),
  InstagramPost: maker("InstagramPost"),
  InstagramStory: maker("InstagramStory"),
  LinkedInBanner: maker("LinkedInBanner"),
  LinkedInPost: maker("LinkedInPost"),
  OgImage: maker("OgImage"),
  XHeader: maker("XHeader"),
  XPost: maker("XPost"),
  YouTubeBanner: maker("YouTubeBanner"),
  YouTubeThumbnail: maker("YouTubeThumbnail"),
  SocialImageResizer: () => import("./components/ImageResizer"),
  ProfilePictureMaker: () => import("./components/ProfilePicture"),
  SocialCharacterCounter: () => import("./components/CharacterCounter"),
};
