/**
 * Security utilities for input sanitization, safe URL handling, and validation.
 */

export const MAX_IMAGE_SRC_LENGTH = 10 * 1024 * 1024; // 10MB

export const SAFE_IMAGE_SRC_REGEX =
  /^(data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+|https:\/\/[^\s"'<>]+)$/;

const DANGEROUS_PROTOCOLS = [
  "javascript:",
  "vbscript:",
  "data:image/svg",
  "data:text/html",
  "data:text/javascript",
  "data:application/javascript",
] as const;

/**
 * Validates whether an image source URL or data URI is safe to render in the DOM/SVG.
 * Only allows HTTPS URLs and base64-encoded PNG, JPEG, and WEBP data URIs.
 * Explicitly rejects javascript:, vbscript:, SVG data URIs, and other scriptable vectors.
 */
export function isSafeImageUrl(src: unknown): boolean {
  if (typeof src !== "string" || !src) {
    return false;
  }

  const trimmed = src.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_IMAGE_SRC_LENGTH) {
    return false;
  }

  const lower = trimmed.toLowerCase();
  for (const dangerous of DANGEROUS_PROTOCOLS) {
    if (lower.startsWith(dangerous)) {
      return false;
    }
  }

  return SAFE_IMAGE_SRC_REGEX.test(trimmed);
}

/**
 * Sanitizes an image URL, returning the original URL if safe, or an empty string if unsafe.
 */
export function sanitizeImageUrl(src: unknown): string {
  return isSafeImageUrl(src) ? (src as string).trim() : "";
}
