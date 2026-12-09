import { Link, useNavigate } from "@tanstack/react-router";
import { FileText, RotateCcw } from "lucide-react";
import { motion } from "motion/react";
import { useEffect } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { isImageType } from "@/lib/chat-schema";
import { useChatStore } from "@/lib/chat-store";
import { messageText, type ChatFilePart, type ChatMessage } from "@/lib/chat-types";
import { Composer } from "./Composer";
import { Star } from "./Star";
import { Welcome } from "./Welcome";

const NO_MESSAGES: ChatMessage[] = [];
const bubbleSpring = { type: "spring", stiffness: 340, damping: 30 } as const;

function UserFiles({ files }: { files: ChatFilePart[] }) {
  if (files.length === 0) return null;
  return (
    <ul className="ml-auto flex flex-wrap justify-end gap-2">
      {files.map((file, index) => (
        <li key={`${file.filename}-${index}`}>
          {isImageType(file.mediaType) ? (
            <img
              src={file.url}
              alt={file.filename}
              loading="lazy"
              className="max-h-56 max-w-full rounded-2xl border border-glass-border object-cover"
            />
          ) : (
            <span className="glass flex items-center gap-2 rounded-2xl px-3 py-2 text-sm">
              <FileText className="size-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{file.filename}</span>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** One chat: the transcript (or the welcome screen) with the floating message box. */
export function ChatView({ chatId }: { chatId: string | null }) {
  const navigate = useNavigate();
  const hydrated = useChatStore((state) => state.hydrated);
  const known = useChatStore((state) =>
    chatId ? state.chats.some((chat) => chat.id === chatId) : true,
  );
  const stored = useChatStore((state) => (chatId ? state.messages[chatId] : NO_MESSAGES));
  const status = useChatStore((state) => (chatId ? state.status[chatId] : undefined)) ?? "ready";
  const error = useChatStore((state) => (chatId ? state.errors[chatId] : undefined));
  const loadChat = useChatStore((state) => state.loadChat);
  const send = useChatStore((state) => state.send);
  const retry = useChatStore((state) => state.retry);
  const stop = useChatStore((state) => state.stop);

  useEffect(() => {
    if (chatId) void loadChat(chatId);
  }, [chatId, loadChat]);

  const messages = stored ?? NO_MESSAGES;
  const handleSend = (text: string, files: ChatFilePart[]) => {
    if (chatId) {
      send(chatId, text, files);
      return;
    }
    // First message of a new chat: give it its own address so a reload restores it.
    const id = crypto.randomUUID();
    send(id, text, files);
    void navigate({ to: "/c/$chatId", params: { chatId: id } });
  };

  if (chatId && hydrated && !known) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
        <Star size={56} />
        <h1 className="text-xl font-medium">Этот чат не найден</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Чаты хранятся только на том устройстве, где были созданы. Возможно, он был удалён.
        </p>
        <Link
          to="/"
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
        >
          Новый чат
        </Link>
      </div>
    );
  }

  return (
    <>
      {chatId === null ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Welcome onPick={(prompt) => handleSend(prompt, [])} />
        </div>
      ) : (
        <Conversation className="flex-1">
          <ConversationContent className="mx-auto w-full max-w-3xl gap-6 px-4 pb-44 pt-4">
            {messages.map((message, index) => {
              const text = messageText(message);
              const files = message.parts.filter(
                (part): part is ChatFilePart => part.type === "file",
              );
              const isLast = index === messages.length - 1;
              return (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 14, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={bubbleSpring}
                >
                  <Message from={message.role} className="max-w-full">
                    {message.role === "user" ? (
                      <>
                        <UserFiles files={files} />
                        {text && (
                          <MessageContent className="max-w-[85%] whitespace-pre-wrap text-base group-[.is-user]:rounded-3xl group-[.is-user]:rounded-br-lg group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                            {text}
                          </MessageContent>
                        )}
                      </>
                    ) : (
                      <MessageContent className="w-full text-base leading-relaxed">
                        <MessageResponse isAnimating={isLast && status === "streaming"}>
                          {text}
                        </MessageResponse>
                      </MessageContent>
                    )}
                  </Message>
                </motion.div>
              );
            })}

            {status === "submitted" && (
              <motion.div
                className="flex items-center gap-3"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={bubbleSpring}
                role="status"
              >
                <Star size={26} generating />
                <Shimmer className="text-base">Думаю…</Shimmer>
              </motion.div>
            )}

            {status === "error" && chatId && (
              <div
                role="alert"
                className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
              >
                <span>{error ?? "Не получилось ответить."}</span>
                <button
                  type="button"
                  onClick={() => retry(chatId)}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 font-medium text-primary-foreground"
                >
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Повторить
                </button>
              </div>
            )}
          </ConversationContent>
          <ConversationScrollButton className="bottom-28" aria-label="Вниз" />
        </Conversation>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-background via-background/80 to-transparent px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-10">
        <div className="pointer-events-auto mx-auto w-full max-w-3xl">
          <Composer
            status={status}
            onSend={handleSend}
            onStop={() => {
              if (chatId) stop(chatId);
            }}
          />
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Титька AI может ошибаться — проверяй важное.
          </p>
        </div>
      </div>
    </>
  );
}
