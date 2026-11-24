import { z } from "zod";

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

export const imageSchema = z.object({
  image: z
    .custom<File | null>(
      (val) => {
        if (val === null || val === undefined) return true;
        if (typeof File !== "undefined" && val instanceof File) return true;
        if (
          typeof val === "object" &&
          val !== null &&
          "size" in val &&
          "type" in val &&
          typeof (val as { size: unknown }).size === "number" &&
          typeof (val as { type: unknown }).type === "string"
        ) {
          return true;
        }
        return false;
      },
      { message: "Expected a valid image file" },
    )
    .refine(
      (file) => !file || file.size <= MAX_FILE_SIZE,
      "Image must be less than 5MB",
    )
    .refine(
      (file) =>
        !file ||
        ACCEPTED_IMAGE_TYPES.includes(
          file.type as (typeof ACCEPTED_IMAGE_TYPES)[number],
        ),
      "Only JPG, PNG, WEBP images are allowed",
    ),
});

export type ImageInput = z.infer<typeof imageSchema>;
