export type ChatTextPart = { type: "text"; text: string };
export type ChatFilePart = {
  type: "file";
  mediaType: string;
  filename: string;
  /** data: URL holding the file. */
  url: string;
};
export type ChatPart = ChatTextPart | ChatFilePart;

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  parts: ChatPart[];
};

export type ChatMeta = { id: string; title: string; updatedAt: number };

export type ChatStatus = "ready" | "submitted" | "streaming" | "error";

export const messageText = (message: ChatMessage) =>
  message.parts
    .filter((part): part is ChatTextPart => part.type === "text")
    .map((part) => part.text)
    .join("");
