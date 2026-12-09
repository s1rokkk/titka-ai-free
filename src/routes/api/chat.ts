import { createFileRoute } from "@tanstack/react-router";
import { chatRequestSchema } from "@/lib/chat-schema";

// Called by the chat screen; streams the tutor's reply. The app has no accounts by design.
export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "Некорректный запрос." }, { status: 400 });
        }
        const parsed = chatRequestSchema.safeParse(body);
        if (!parsed.success) {
          return Response.json(
            { error: "Сообщение или файл не подходят. Файлы — до 4 МБ." },
            { status: 400 },
          );
        }
        const { streamTutorReply } = await import("@/lib/chat.server");
        return new Response(
          streamTutorReply(parsed.data.messages, request.signal, parsed.data.model),
          {
            headers: {
              "Content-Type": "application/x-ndjson; charset=utf-8",
              "Cache-Control": "no-store",
            },
          },
        );
      },
    },
  },
});
