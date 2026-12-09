import { ArrowUp, FileText, Plus, Square, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  PromptInput,
  PromptInputButton,
  PromptInputProvider,
  PromptInputSubmit,
  PromptInputTextarea,
  usePromptInputAttachments,
  usePromptInputController,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { InputGroupAddon } from "@/components/ui/input-group";
import { ACCEPTED_FILE_TYPES, MAX_FILES, MAX_FILE_BYTES, isImageType } from "@/lib/chat-schema";
import type { ChatFilePart, ChatStatus } from "@/lib/chat-types";

type ComposerProps = {
  status: ChatStatus;
  onSend: (text: string, files: ChatFilePart[]) => void;
  onStop: () => void;
};

const ERRORS = {
  max_file_size: "Файл слишком большой — можно до 4 МБ.",
  accept: "Можно прикрепить JPG, PNG, WEBP, PDF или текстовый файл.",
  max_files: `Можно прикрепить не больше ${MAX_FILES} файлов.`,
} as const;

function AttachButton() {
  const attachments = usePromptInputAttachments();
  return (
    <PromptInputButton
      aria-label="Прикрепить файл"
      onClick={() => attachments.openFileDialog()}
      className="size-10 rounded-full border border-glass-border bg-background/60 text-foreground hover:bg-accent"
    >
      <Plus className="size-5" aria-hidden="true" />
    </PromptInputButton>
  );
}

function AttachmentPreviews() {
  const attachments = usePromptInputAttachments();
  return (
    <AnimatePresence initial={false}>
      {attachments.files.length > 0 && (
        <motion.ul
          aria-label="Прикреплённые файлы"
          className="flex flex-wrap gap-2 px-2 pt-2"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
        >
          {attachments.files.map((file) => (
            <motion.li
              key={file.id}
              layout
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative"
            >
              {isImageType(file.mediaType) ? (
                <img
                  src={file.url}
                  alt={file.filename ?? "Изображение"}
                  className="size-16 rounded-2xl border border-glass-border object-cover"
                />
              ) : (
                <span className="flex h-16 max-w-44 items-center gap-2 rounded-2xl border border-glass-border bg-background/60 px-3 text-xs">
                  <FileText className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{file.filename ?? "Файл"}</span>
                </span>
              )}
              <button
                type="button"
                onClick={() => attachments.remove(file.id)}
                aria-label={`Убрать ${file.filename ?? "файл"}`}
                className="absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </AnimatePresence>
  );
}

function ComposerInner({ status, onSend, onStop }: ComposerProps) {
  const controller = usePromptInputController();
  const attachments = usePromptInputAttachments();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const generating = status === "submitted" || status === "streaming";
  const empty = controller.textInput.value.trim() === "" && attachments.files.length === 0;

  // Keep the cursor in the message box: on open and whenever an answer finishes.
  useEffect(() => {
    if (!generating) textareaRef.current?.focus();
  }, [generating]);

  const handleSubmit = (message: PromptInputMessage) => {
    const files: ChatFilePart[] = message.files.map((file) => ({
      type: "file",
      mediaType: file.mediaType,
      filename: file.filename ?? "Файл",
      url: file.url,
    }));
    onSend(message.text, files);
  };

  return (
    <div className="glass rounded-[28px] p-1.5 transition-shadow focus-within:ring-1 focus-within:ring-ring">
      <AttachmentPreviews />
      <PromptInput
        accept={ACCEPTED_FILE_TYPES}
        multiple
        maxFiles={MAX_FILES}
        maxFileSize={MAX_FILE_BYTES}
        onError={(error) => toast.error(ERRORS[error.code])}
        onSubmit={handleSubmit}
        className="[&_[data-slot=input-group]]:items-end [&_[data-slot=input-group]]:rounded-[22px] [&_[data-slot=input-group]]:border-0 [&_[data-slot=input-group]]:bg-transparent [&_[data-slot=input-group]]:shadow-none [&_[data-slot=input-group]]:ring-0!"
      >
        <InputGroupAddon align="inline-start" className="py-0 pl-0 has-[>button]:ml-0">
          <AttachButton />
        </InputGroupAddon>
        <PromptInputTextarea
          ref={textareaRef}
          aria-label="Сообщение"
          placeholder="Спроси что-нибудь…"
          rows={1}
          className="max-h-40 min-h-10 px-2 py-2.5 text-base"
          onKeyDown={(event) => {
            // While an answer is being written, Enter must not send or clear the draft.
            if (event.key === "Enter" && !event.shiftKey && (generating || empty)) {
              event.preventDefault();
            }
          }}
        />
        <InputGroupAddon align="inline-end" className="py-0 pr-0 has-[>button]:mr-0">
          <PromptInputSubmit
            status={status}
            onStop={onStop}
            disabled={!generating && empty}
            aria-label={generating ? "Остановить" : "Отправить"}
            className="size-10 rounded-full"
          >
            {generating ? (
              <Square className="size-4 fill-current" aria-hidden="true" />
            ) : (
              <ArrowUp className="size-5" aria-hidden="true" />
            )}
          </PromptInputSubmit>
        </InputGroupAddon>
      </PromptInput>
    </div>
  );
}

/** Floating glass message box: "+" to attach on the left, send or stop on the right. */
export function Composer(props: ComposerProps) {
  return (
    <PromptInputProvider>
      <ComposerInner {...props} />
    </PromptInputProvider>
  );
}
