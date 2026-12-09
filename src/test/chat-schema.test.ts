import { describe, expect, it } from "vitest";
import { MAX_FILE_BYTES, chatRequestSchema } from "@/lib/chat-schema";

const withFile = (mediaType: string, bytes: number) => ({
  messages: [
    {
      role: "user",
      parts: [
        {
          type: "file",
          mediaType,
          filename: "file",
          url: `data:${mediaType};base64,${"A".repeat(Math.ceil((bytes * 4) / 3))}`,
        },
      ],
    },
  ],
});

describe("chat attachments", () => {
  it("accepts JPG, PNG, WEBP, PDF and text files", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp", "application/pdf", "text/plain"]) {
      expect(chatRequestSchema.safeParse(withFile(type, 1000)).success).toBe(true);
    }
  });

  it("rejects other file types", () => {
    expect(chatRequestSchema.safeParse(withFile("image/gif", 1000)).success).toBe(false);
    expect(chatRequestSchema.safeParse(withFile("video/mp4", 1000)).success).toBe(false);
  });

  it("allows files up to 4 MB and rejects larger ones", () => {
    expect(MAX_FILE_BYTES).toBe(4 * 1024 * 1024);
    expect(chatRequestSchema.safeParse(withFile("image/png", MAX_FILE_BYTES - 3)).success).toBe(
      true,
    );
    expect(chatRequestSchema.safeParse(withFile("image/png", MAX_FILE_BYTES + 1024)).success).toBe(
      false,
    );
  });
});
