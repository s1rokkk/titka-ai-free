import { del as idbDel, get as idbGet, set as idbSet } from "idb-keyval";
import { create } from "zustand";
import type { ChatFilePart, ChatMessage, ChatMeta, ChatStatus } from "./chat-types";

const CHATS_KEY = "titka.chats";
const MODEL_KEY = "titka.model";
const DEFAULT_MODEL = "openrouter/free";
const messagesKey = (id: string) => `titka.messages.${id}`;
const GENERIC_ERROR = "Не получилось ответить. Проверь интернет и попробуй ещё раз.";

// Browser-only: one Stop handle per chat that is generating.
const aborts = new Map<string, AbortController>();

type ChatState = {
  hydrated: boolean;
  selectedModel: string;
  chats: ChatMeta[];
  messages: Record<string, ChatMessage[] | undefined>;
  status: Record<string, ChatStatus | undefined>;
  errors: Record<string, string | undefined>;
  hydrate: () => void;
  setModel: (model: string) => void;
  loadChat: (id: string) => Promise<void>;
  send: (id: string, text: string, files: ChatFilePart[]) => void;
  retry: (id: string) => void;
  stop: (id: string) => void;
  deleteChat: (id: string) => void;
};

const saveChats = (chats: ChatMeta[]) => {
  try {
    localStorage.setItem(CHATS_KEY, JSON.stringify(chats));
  } catch (error) {
    console.error("could not save the chat list", error);
  }
};

const saveMessages = (id: string, messages: ChatMessage[]) => {
  idbSet(messagesKey(id), messages).catch((error: unknown) =>
    console.error("could not save the chat", error),
  );
};

const titleFor = (text: string, files: ChatFilePart[]) => {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean) return clean.length > 48 ? `${clean.slice(0, 48)}…` : clean;
  return files[0]?.filename ?? "Новый чат";
};

export const useChatStore = create<ChatState>((set, get) => {
  const setMessages = (id: string, messages: ChatMessage[]) =>
    set((state) => ({ messages: { ...state.messages, [id]: messages } }));
  const setStatus = (id: string, status: ChatStatus, error?: string) =>
    set((state) => ({
      status: { ...state.status, [id]: status },
      errors: { ...state.errors, [id]: error },
    }));

  const run = async (id: string) => {
    const history = get().messages[id] ?? [];
    const controller = new AbortController();
    aborts.set(id, controller);
    setStatus(id, "submitted");

    const assistantId = crypto.randomUUID();
    let text = "";
    let failure: string | undefined;
    const push = () =>
      setMessages(id, [
        ...history,
        { id: assistantId, role: "assistant", parts: [{ type: "text", text }] },
      ]);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: get().selectedModel,
          messages: history.map(({ role, parts }) => ({ role, parts })),
        }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? GENERIC_ERROR);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const handle = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line) as { t: string; v?: string };
        if (event.t === "delta" && event.v) {
          text += event.v;
          if (get().status[id] !== "streaming") setStatus(id, "streaming");
          push();
        } else if (event.t === "error") {
          failure = event.v ?? GENERIC_ERROR;
        }
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        lines.forEach(handle);
      }
      handle(buffer);
      if (!text && !failure) failure = GENERIC_ERROR;
    } catch (error) {
      if (!controller.signal.aborted) {
        failure = error instanceof Error && error.message ? error.message : GENERIC_ERROR;
        if (error instanceof TypeError) failure = GENERIC_ERROR;
      }
    } finally {
      if (aborts.get(id) === controller) aborts.delete(id);
    }

    const current = get().messages[id];
    if (!current || !get().chats.some((chat) => chat.id === id)) return;
    saveMessages(id, current);
    setStatus(id, failure ? "error" : "ready", failure);
  };

  return {
    hydrated: false,
    selectedModel: DEFAULT_MODEL,
    chats: [],
    messages: {},
    status: {},
    errors: {},

    hydrate: () => {
      if (get().hydrated || typeof window === "undefined") return;
      let chats: ChatMeta[] = [];
      let savedModel = DEFAULT_MODEL;
      try {
        const raw = localStorage.getItem(CHATS_KEY);
        if (raw) chats = JSON.parse(raw) as ChatMeta[];
        const storedModel = localStorage.getItem(MODEL_KEY);
        if (storedModel) savedModel = storedModel;
      } catch (error) {
        console.error("could not read saved chats", error);
      }
      set({
        hydrated: true,
        selectedModel: savedModel,
        chats: Array.isArray(chats) ? chats : [],
      });
    },

    setModel: (model) => {
      set({ selectedModel: model });
      try {
        localStorage.setItem(MODEL_KEY, model);
      } catch {
        // ignore in private browsing
      }
    },

    loadChat: async (id) => {
      if (get().messages[id]) return;
      let stored: ChatMessage[] = [];
      try {
        stored = (await idbGet<ChatMessage[]>(messagesKey(id))) ?? [];
      } catch (error) {
        console.error("could not read the chat", error);
      }
      if (!get().messages[id]) setMessages(id, stored);
    },

    send: (id, text, files) => {
      const busy = get().status[id];
      if (busy === "submitted" || busy === "streaming") return;
      const message: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        parts: [...files, ...(text.trim() ? [{ type: "text" as const, text: text.trim() }] : [])],
      };
      if (message.parts.length === 0) return;
      const next = [...(get().messages[id] ?? []), message];
      const existing = get().chats.find((chat) => chat.id === id);
      const meta: ChatMeta = {
        id,
        title: existing?.title ?? titleFor(text, files),
        updatedAt: Date.now(),
      };
      const chats = [meta, ...get().chats.filter((chat) => chat.id !== id)];
      set((state) => ({ chats, messages: { ...state.messages, [id]: next } }));
      saveChats(chats);
      saveMessages(id, next);
      void run(id);
    },

    retry: (id) => {
      const busy = get().status[id];
      if (busy === "submitted" || busy === "streaming") return;
      const current = get().messages[id] ?? [];
      const last = current.at(-1);
      if (last?.role === "assistant") setMessages(id, current.slice(0, -1));
      void run(id);
    },

    stop: (id) => aborts.get(id)?.abort(),

    deleteChat: (id) => {
      aborts.get(id)?.abort();
      const chats = get().chats.filter((chat) => chat.id !== id);
      set((state) => {
        const { [id]: _removed, ...messages } = state.messages;
        return { chats, messages, status: { ...state.status, [id]: "ready" } };
      });
      saveChats(chats);
      idbDel(messagesKey(id)).catch((error: unknown) =>
        console.error("could not delete the chat", error),
      );
    },
  };
});

export const selectIsGenerating = (state: ChatState) =>
  Object.values(state.status).some((status) => status === "submitted" || status === "streaming");
