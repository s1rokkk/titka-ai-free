import { Link } from "@tanstack/react-router";
import { ChevronDown, Moon, PanelLeft, Sparkles, Sun } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { selectIsGenerating, useChatStore } from "@/lib/chat-store";
import { SidebarContent } from "./Sidebar";
import { Logo } from "./Star";

const THEME_KEY = "titka.theme";
const spring = { type: "spring", stiffness: 320, damping: 34 } as const;

type FreeModelOption = {
  id: string;
  label: string;
};

const PINNED_FREE_MODELS: FreeModelOption[] = [
  { id: "openrouter/free", label: "Автовыбор (Smart)" },
  { id: "google/gemma-4-31b-it:free", label: "Gemma 4 31B (Русский)" },
  { id: "nvidia/nemotron-3.5-super-vl:free", label: "Nemotron VL (Задачи и фото)" },
];

const toggleTheme = () => {
  const dark = !document.documentElement.classList.contains("dark");
  document.documentElement.classList.toggle("dark", dark);
  try {
    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  } catch {
    // private mode: the choice lasts for this visit only
  }
};

const iconButton =
  "flex size-10 items-center justify-center rounded-full text-foreground transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring";

export function AppShell({ children }: { children: ReactNode }) {
  const isMobile = useIsMobile();
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [models, setModels] = useState<FreeModelOption[]>(PINNED_FREE_MODELS);
  const hydrate = useChatStore((state) => state.hydrate);
  const selectedModel = useChatStore((state) => state.selectedModel);
  const setModel = useChatStore((state) => state.setModel);
  const generating = useChatStore(selectIsGenerating);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  // Dynamically load all currently available :free models from OpenRouter
  useEffect(() => {
    let active = true;
    fetch("https://openrouter.ai/api/v1/models")
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: Array<{ id: string; name?: string; pricing?: { prompt?: string; completion?: string } }> } | null) => {
        if (!active || !json?.data) return;
        const pinnedIds = new Set(PINNED_FREE_MODELS.map((m) => m.id));
        const fetched: FreeModelOption[] = json.data
          .filter(
            (m) =>
              m.id.endsWith(":free") &&
              !pinnedIds.has(m.id) &&
              m.pricing?.prompt === "0" &&
              m.pricing?.completion === "0",
          )
          .map((m) => ({
            id: m.id,
            label: (m.name ?? m.id).replace(/\s*\(free\)\s*$/i, "").replace(/:free$/, ""),
          }))
          .sort((a, b) => a.label.localeCompare(b.label));

        if (fetched.length > 0) {
          setModels([...PINNED_FREE_MODELS, ...fetched]);
        }
      })
      .catch(() => {
        // Keep pinned models if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleSidebar = () =>
    isMobile ? setMobileOpen((open) => !open) : setDesktopOpen((open) => !open);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background text-foreground">
      {/* Desktop: the panel slides open and pushes the chat. */}
      <motion.aside
        initial={false}
        animate={{ width: desktopOpen ? 288 : 0 }}
        transition={spring}
        className="hidden shrink-0 overflow-hidden bg-glass md:block"
        {...(desktopOpen ? {} : { inert: true })}
      >
        <div className="h-full w-72 overflow-hidden border-r border-glass-border">
          <SidebarContent />
        </div>
      </motion.aside>

      {/* Phone: the panel floats over the chat. */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Закрыть список чатов"
              className="fixed inset-0 z-40 bg-background/60 backdrop-blur-sm md:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              className="glass fixed inset-y-0 left-0 z-50 rounded-r-3xl pt-[env(safe-area-inset-top)] md:hidden"
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={spring}
            >
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="relative flex min-w-0 flex-1 flex-col">
        <header className="grid min-h-14 shrink-0 grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-1.5 px-3 pt-[env(safe-area-inset-top)]">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Список чатов"
            className={iconButton}
          >
            <PanelLeft className="size-5" aria-hidden="true" />
          </button>

          <Link to="/" className="justify-self-start rounded-full px-2 py-1">
            <Logo generating={generating} />
          </Link>

          {/* Free OpenRouter Model Selector */}
          <div className="relative flex items-center">
            <Sparkles
              className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            <select
              aria-label="Выбор бесплатной модели"
              value={selectedModel}
              onChange={(e) => setModel(e.target.value)}
              className="glass h-9 max-w-[145px] cursor-pointer appearance-none truncate rounded-full pl-8 pr-7 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:max-w-[210px]"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id} className="bg-background text-foreground">
                  {m.label}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2.5 size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Сменить тему"
            className={iconButton}
          >
            <Sun className="hidden size-5 dark:block" aria-hidden="true" />
            <Moon className="size-5 dark:hidden" aria-hidden="true" />
          </button>
        </header>
        <main className="relative flex min-h-0 flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}
