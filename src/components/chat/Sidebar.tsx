import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { MessageSquare, Plus, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useChatStore } from "@/lib/chat-store";
import { cn } from "@/lib/utils";

/** Saved chats, newest first, with a new-chat action and a delete button per chat. */
export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const chats = useChatStore((state) => state.chats);
  const deleteChat = useChatStore((state) => state.deleteChat);
  const params = useParams({ strict: false });
  const activeId = params.chatId;
  const navigate = useNavigate();

  const remove = (id: string, title: string) => {
    if (!window.confirm(`Удалить чат «${title}»?`)) return;
    deleteChat(id);
    if (id === activeId) void navigate({ to: "/" });
  };

  return (
    <nav aria-label="Чаты" className="flex h-full w-72 flex-col gap-3 p-3">
      <Link
        to="/"
        {...(onNavigate ? { onClick: onNavigate } : {})}
        className="flex h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-transform hover:scale-[1.01] active:scale-[0.98]"
      >
        <Plus className="size-4" aria-hidden="true" />
        Новый чат
      </Link>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {chats.length === 0 ? (
          <p className="px-3 py-6 text-sm text-muted-foreground">
            Здесь появятся твои чаты. Они хранятся только на этом устройстве.
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            <AnimatePresence initial={false}>
              {chats.map((chat) => (
                <motion.li
                  key={chat.id}
                  layout
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className={cn(
                    "grid grid-cols-[minmax(0,1fr)_auto] items-center rounded-xl transition-colors hover:bg-accent",
                    chat.id === activeId && "bg-accent",
                  )}
                >
                  <Link
                    to="/c/$chatId"
                    params={{ chatId: chat.id }}
                    {...(onNavigate ? { onClick: onNavigate } : {})}
                    className="flex min-w-0 items-center gap-2 py-2.5 pl-3 text-sm"
                  >
                    <MessageSquare
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="truncate">{chat.title}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => remove(chat.id, chat.title)}
                    aria-label={`Удалить чат «${chat.title}»`}
                    className="mr-1 flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </nav>
  );
}
