/**
 * Photo URL for link previews (Open Graph). The originals are 1-2 MB, which chat
 * apps load slowly or skip; this serves the resized copy. Width and quality must
 * be listed in next.config.ts (images.deviceSizes and images.qualities).
 */
export function shareImage(src: string): string {
  return `/_next/image?url=${encodeURIComponent(src)}&w=1080&q=72`;
}
