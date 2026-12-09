import { z } from "zod";

/** Attachment rules: JPG, PNG, WEBP, PDF or text files, up to 4 MB each. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_FILES = 4;
export const ACCEPTED_FILE_TYPES = "image/jpeg,image/png,image/webp,application/pdf,text/*";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const isImageType = (mediaType: string) => IMAGE_TYPES.includes(mediaType);
export const isAcceptedType = (mediaType: string) =>
  isImageType(mediaType) || mediaType === "application/pdf" || mediaType.startsWith("text/");

/** Only allow strictly free OpenRouter models. */
export const isFreeModelId = (model: string) =>
  model === "openrouter/free" || (model.length <= 120 && model.endsWith(":free"));

/** Size in bytes of the file inside a base64 data: URL. */
export const dataUrlBytes = (url: string) => {
  const base64 = url.slice(url.indexOf(",") + 1).replace(/=+$/, "");
  return Math.floor((base64.length * 3) / 4);
};

const textPart = z.object({ type: z.literal("text"), text: z.string().max(100_000) });
const filePart = z.object({
  type: z.literal("file"),
  mediaType: z.string().refine(isAcceptedType, "unsupported file type"),
  filename: z.string().max(300),
  url: z
    .string()
    .startsWith("data:")
    .refine((url) => dataUrlBytes(url) <= MAX_FILE_BYTES, "file larger than 4 MB"),
});

export const chatRequestSchema = z.object({
  model: z.string().refine(isFreeModelId, "only free models are allowed").optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        parts: z.array(z.union([textPart, filePart])).max(12),
      }),
    )
    .min(1)
    .max(80),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;
