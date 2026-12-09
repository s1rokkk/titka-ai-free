import { isImageType, type ChatRequest } from "./chat-schema";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const FALLBACK_MODEL = "openrouter/free";

const INSTRUCTIONS = `Ты — «Титька AI», дружелюбный школьный помощник по учёбе для учеников 10–15 лет.
Отвечай по-русски (или на языке ученика), просто и по делу, с примерами из жизни.
Не выдавай сразу готовый ответ на домашнее задание: объясняй ход решения по шагам и помогай ученику дойти до ответа самому; если он просит проверить решение — укажи, где именно ошибка и почему.
Оформляй ответ в Markdown: короткие абзацы, списки, заголовки при необходимости.
Формулы пиши в LaTeX: внутри строки в $...$, отдельной строкой в $$...$$. Код — в блоках с указанием языка.
Если вопрос не про учёбу, отвечай кратко и доброжелательно. Не обсуждай темы, неподходящие для школьников.`;

const MAX_HISTORY = 40;
const MAX_TEXT_FILE_CHARS = 60_000;

const decodeTextDataUrl = (url: string) => {
  const comma = url.indexOf(",");
  const meta = url.slice(0, comma);
  const body = url.slice(comma + 1);
  if (!meta.includes(";base64")) return decodeURIComponent(body);
  const binary = atob(body);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

type OpenRouterContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
  | { type: "file"; file: { filename: string; file_data: string } };

type OpenRouterMessage = {
  role: "system" | "user" | "assistant";
  content: string | OpenRouterContentPart[];
};

const toOpenRouterMessages = (messages: ChatRequest["messages"]): OpenRouterMessage[] => {
  const mapped: OpenRouterMessage[] = messages.slice(-MAX_HISTORY).map((message) => {
    if (message.role === "assistant") {
      const text = message.parts.map((part) => (part.type === "text" ? part.text : "")).join("");
      return { role: "assistant", content: text };
    }

    const content: OpenRouterContentPart[] = message.parts.map((part) => {
      if (part.type === "text") {
        return { type: "text", text: part.text };
      }
      if (isImageType(part.mediaType)) {
        return { type: "image_url", image_url: { url: part.url } };
      }
      if (part.mediaType === "application/pdf") {
        return {
          type: "file",
          file: { filename: part.filename, file_data: part.url },
        };
      }
      const text = decodeTextDataUrl(part.url).slice(0, MAX_TEXT_FILE_CHARS);
      return { type: "text", text: `Файл «${part.filename}»:\n\n${text}` };
    });

    return { role: "user", content };
  });

  return [{ role: "system", content: INSTRUCTIONS }, ...mapped];
};

const explainStatus = (status: number) => {
  if (status === 401) return "Неверный API-ключ OpenRouter. Проверь настройки сервера.";
  if (status === 402) return "На аккаунте OpenRouter отрицательный баланс или исчерпан лимит.";
  if (status === 429) return "Слишком много запросов сразу. Подожди полминуты и попробуй снова.";
  if (status === 404) return "Выбранная бесплатная модель временно недоступна. Попробуй «Автовыбор».";
  return "Не получилось получить ответ от нейросети. Попробуй ещё раз.";
};

async function requestOpenRouter(
  apiKey: string,
  model: string,
  messages: OpenRouterMessage[],
  signal: AbortSignal,
) {
  return fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://titka-ai.vercel.app",
      "X-Title": "Titka AI School",
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
    }),
    signal,
  });
}

/** Streams the tutor's reply as NDJSON lines: {t:"delta",v} | {t:"error",v} | {t:"done"}. */
export function streamTutorReply(
  messages: ChatRequest["messages"],
  signal: AbortSignal,
  requestedModel?: string,
) {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (line: { t: "delta" | "error" | "done"; v?: string }) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));

      try {
        const apiKey = process.env.OPENROUTER_API_KEY?.trim();
        if (!apiKey) {
          send({
            t: "error",
            v: "Не настроен ключ OPENROUTER_API_KEY на сервере.",
          });
          return;
        }

        const primaryModel = requestedModel || FALLBACK_MODEL;
        const formattedMessages = toOpenRouterMessages(messages);

        let response = await requestOpenRouter(apiKey, primaryModel, formattedMessages, signal);

        // If the chosen free model is rate-limited or unavailable, automatically fall back to openrouter/free.
        if (!response.ok && primaryModel !== FALLBACK_MODEL && [404, 429, 502, 503].includes(response.status)) {
          response = await requestOpenRouter(apiKey, FALLBACK_MODEL, formattedMessages, signal);
        }

        if (!response.ok || !response.body) {
          const errText = await response.text().catch(() => "");
          console.error("OpenRouter error:", response.status, errText);
          send({ t: "error", v: explainStatus(response.status) });
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line || !line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (payload === "[DONE]") continue;

            try {
              const parsed = JSON.parse(payload) as {
                choices?: Array<{ delta?: { content?: string } }>;
                error?: { message?: string };
              };
              if (parsed.error?.message) {
                send({ t: "error", v: parsed.error.message });
                return;
              }
              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) send({ t: "delta", v: delta });
            } catch {
              // ignore malformed SSE keep-alive chunks
            }
          }
        }

        send({ t: "done" });
      } catch (error) {
        if (!signal.aborted) {
          console.error("chat failure", error);
          send({ t: "error", v: "Не получилось ответить. Попробуй ещё раз." });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });
}
