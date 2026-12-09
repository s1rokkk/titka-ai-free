import { createFileRoute } from "@tanstack/react-router";
import { ChatView } from "@/components/chat/ChatView";

// A saved chat. Its content lives only in the visitor's browser, so there is nothing to index.
export const Route = createFileRoute("/c/$chatId")({
  head: () => ({
    meta: [
      { title: "Чат — Титька AI" },
      { name: "description", content: "Сохранённый чат в Титька AI." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Чат — Титька AI" },
      { property: "og:description", content: "Сохранённый чат в Титька AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChatPage,
});

function ChatPage() {
  const { chatId } = Route.useParams();
  return <ChatView key={chatId} chatId={chatId} />;
}
