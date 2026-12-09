import { createFileRoute } from "@tanstack/react-router";
import { ChatView } from "@/components/chat/ChatView";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Титька AI — школьный ИИ-помощник" },
      {
        name: "description",
        content:
          "Титька AI объяснит тему простым языком, проверит решение, подготовит к тесту и поможет с сочинением.",
      },
      { property: "og:title", content: "Титька AI — школьный ИИ-помощник" },
      {
        property: "og:description",
        content: "Объяснит тему, проверит решение, подготовит к тесту и поможет с сочинением.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <ChatView chatId={null} />;
}
