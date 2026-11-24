import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  isSafeImageUrl,
  sanitizeImageUrl,
  MAX_IMAGE_SRC_LENGTH,
} from "../security";
import { elementSchema, shareBoardDataSchema } from "@/src/features/v1/schema/share.schema";
import { imageSchema } from "@/src/features/v1/schema/image.schema";
import {
  createOwnerCapability,
  isOwnerCapabilityValid,
} from "@/src/features/v3/realtime/api/owner-capability";

describe("SEC-04: Image URL & Protocol Sanitization", () => {
  it("allows valid HTTPS image URLs", () => {
    expect(isSafeImageUrl("https://example.com/image.png")).toBe(true);
    expect(isSafeImageUrl("https://cdn.domain.org/photos/art-123.webp?size=large")).toBe(true);
    expect(isSafeImageUrl("https://storage.googleapis.com/bucket/pic.jpg")).toBe(true);
  });

  it("allows safe base64 data URIs (PNG, JPEG, WEBP)", () => {
    const pngData = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const jpegData = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
    const webpData = "data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";

    expect(isSafeImageUrl(pngData)).toBe(true);
    expect(isSafeImageUrl(jpegData)).toBe(true);
    expect(isSafeImageUrl(webpData)).toBe(true);
  });

  it("rejects dangerous or scriptable protocols (XSS vectors)", () => {
    expect(isSafeImageUrl("javascript:alert(document.cookie)")).toBe(false);
    expect(isSafeImageUrl("JAVASCRIPT:alert(1)")).toBe(false);
    expect(isSafeImageUrl("javascript:void(0)")).toBe(false);
    expect(isSafeImageUrl("vbscript:MsgBox(1)")).toBe(false);
    expect(isSafeImageUrl("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxzY3JpcHQ+YWxlcnQoMSk8L3NjcmlwdD48L3N2Zz4=")).toBe(false);
    expect(isSafeImageUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeImageUrl("data:text/javascript;base64,YWxlcnQoMSk=")).toBe(false);
  });

  it("rejects insecure HTTP and invalid URLs", () => {
    expect(isSafeImageUrl("http://example.com/insecure.png")).toBe(false);
    expect(isSafeImageUrl("/relative/path/image.png")).toBe(false);
    expect(isSafeImageUrl("ftp://example.com/image.png")).toBe(false);
    expect(isSafeImageUrl("")).toBe(false);
    expect(isSafeImageUrl(null)).toBe(false);
    expect(isSafeImageUrl(undefined)).toBe(false);
  });

  it("rejects image sources exceeding length bounds", () => {
    const hugeUrl = "https://example.com/" + "a".repeat(MAX_IMAGE_SRC_LENGTH + 10);
    expect(isSafeImageUrl(hugeUrl)).toBe(false);
  });

  it("sanitizes unsafe URLs to empty string", () => {
    expect(sanitizeImageUrl("javascript:alert(1)")).toBe("");
    expect(sanitizeImageUrl("https://example.com/valid.png")).toBe("https://example.com/valid.png");
  });
});

describe("SEC-04: Share Schema Image Validation", () => {
  it("accepts valid image elements with safe sources", () => {
    const validImageElement = {
      id: "img-1",
      type: "image",
      x: 10,
      y: 20,
      width: 100,
      height: 100,
      src: "https://example.com/valid.png",
    };

    const result = elementSchema.safeParse(validImageElement);
    expect(result.success).toBe(true);
  });

  it("rejects image elements with unsafe javascript: URLs", () => {
    const maliciousElement = {
      id: "img-2",
      type: "image",
      x: 10,
      y: 20,
      width: 100,
      height: 100,
      src: "javascript:alert('xss')",
    };

    const result = elementSchema.safeParse(maliciousElement);
    expect(result.success).toBe(false);
  });

  it("rejects image elements with SVG data URIs", () => {
    const svgElement = {
      id: "img-3",
      type: "image",
      x: 10,
      y: 20,
      width: 100,
      height: 100,
      src: "data:image/svg+xml;utf8,<svg onload=alert(1)>",
    };

    const result = elementSchema.safeParse(svgElement);
    expect(result.success).toBe(false);
  });

  it("validates full board data schema with image elements", () => {
    const boardData = {
      elements: [
        {
          id: "img-4",
          type: "image",
          x: 0,
          y: 0,
          width: 50,
          height: 50,
          src: "https://example.com/logo.webp",
        },
      ],
      backgroundColor: "bg-white",
      backgroundGrid: "grid",
    };

    const result = shareBoardDataSchema.safeParse(boardData);
    expect(result.success).toBe(true);
  });
});

describe("SEC-04: Image Upload Schema Validation", () => {
  it("accepts files within 5MB and allowed types (JPEG, PNG, WEBP)", () => {
    const validFile = {
      size: 2 * 1024 * 1024,
      type: "image/png",
    };

    const result = imageSchema.safeParse({ image: validFile });
    expect(result.success).toBe(true);
  });

  it("rejects files exceeding 5MB limit", () => {
    const oversizedFile = {
      size: 6 * 1024 * 1024,
      type: "image/png",
    };

    const result = imageSchema.safeParse({ image: oversizedFile });
    expect(result.success).toBe(false);
  });

  it("rejects unsupported MIME types (SVG, GIF, PDF)", () => {
    const svgFile = {
      size: 1024,
      type: "image/svg+xml",
    };
    const pdfFile = {
      size: 1024,
      type: "application/pdf",
    };

    expect(imageSchema.safeParse({ image: svgFile }).success).toBe(false);
    expect(imageSchema.safeParse({ image: pdfFile }).success).toBe(false);
  });

  it("handles null or undefined image gracefully", () => {
    expect(imageSchema.safeParse({ image: null }).success).toBe(true);
    expect(imageSchema.safeParse({ image: undefined }).success).toBe(true);
  });
});

describe("SEC-02 & SEC-03: Owner Capability Verification", () => {
  const originalSecret = process.env.SUPABASE_SERVICE_ROLE_KEY;

  beforeEach(() => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-secret-key-for-hmac-signatures";
  });

  afterEach(() => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = originalSecret;
  });

  it("generates a valid capability token that passes verification", () => {
    const sessionId = "session-abc-123";
    const token = createOwnerCapability(sessionId);
    expect(token).toBeTruthy();
    expect(token).toContain(sessionId);

    const isValid = isOwnerCapabilityValid(token!, sessionId);
    expect(isValid).toBe(true);
  });

  it("rejects tampered or forged capability tokens", () => {
    const sessionId = "session-abc-123";
    const validToken = createOwnerCapability(sessionId)!;
    const tamperedToken = validToken.slice(0, -4) + "beef";

    expect(isOwnerCapabilityValid(tamperedToken, sessionId)).toBe(false);
  });

  it("rejects capability token presented for a different session", () => {
    const session1 = "session-1";
    const session2 = "session-2";
    const token1 = createOwnerCapability(session1)!;

    expect(isOwnerCapabilityValid(token1, session2)).toBe(false);
  });

  it("rejects invalid, malformed, or empty tokens", () => {
    expect(isOwnerCapabilityValid(undefined, "session-1")).toBe(false);
    expect(isOwnerCapabilityValid("", "session-1")).toBe(false);
    expect(isOwnerCapabilityValid("malformed-token-no-dot", "session-1")).toBe(false);
  });
});
