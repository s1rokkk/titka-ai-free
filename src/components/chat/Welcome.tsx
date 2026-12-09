import { BookOpen, ClipboardCheck, PenLine, Target } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Star } from "./Star";

const GREETINGS = [
  "Привет! В какой теме разберёмся сегодня?",
  "Какой предмет штурмуем?",
  "Готов помочь с учёбой. С чего начнём?",
  "Застрял на задаче? Давай разберёмся вместе",
];

const STARTERS = [
  {
    title: "Объясни на пальцах",
    prompt: "Объясни сложную тему из учебника простым языком с примерами",
    icon: BookOpen,
  },
  {
    title: "Проверь моё решение",
    prompt: "Я напишу или прикреплю своё решение, а ты подскажи, где ошибка",
    icon: ClipboardCheck,
  },
  {
    title: "Подготовь к тесту",
    prompt: "Задай мне 5 вопросов по теме, чтобы проверить знания",
    icon: Target,
  },
  {
    title: "План для сочинения",
    prompt: "Помоги составить структуру и подобрать аргументы",
    icon: PenLine,
  },
];

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } },
};
const item = {
  hidden: { opacity: 0, y: 18, scale: 0.97 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring" as const, stiffness: 300, damping: 26 },
  },
};

export function Welcome({ onPick }: { onPick: (prompt: string) => void }) {
  // Picked after the page is live so the server and the browser agree on the first paint.
  const [greeting, setGreeting] = useState<string | null>(null);
  useEffect(() => {
    setGreeting(GREETINGS[Math.floor(Math.random() * GREETINGS.length)] ?? null);
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 pb-44 pt-6 text-center sm:pt-[12vh]">
      <motion.div
        initial={{ opacity: 0, scale: 0.6 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 200, damping: 18 }}
      >
        <Star size={76} />
      </motion.div>

      <h1 className="mt-6 min-h-[2.5em] text-balance text-2xl font-medium tracking-tight sm:text-3xl">
        {greeting && (
          <motion.span
            className="inline-block"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
          >
            {greeting}
          </motion.span>
        )}
      </h1>

      <motion.ul
        className="mt-6 grid w-full grid-cols-2 gap-3"
        variants={container}
        initial="hidden"
        animate="show"
      >
        {STARTERS.map((starter) => (
          <motion.li key={starter.title} variants={item}>
            <motion.button
              type="button"
              onClick={() => onPick(starter.prompt)}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 24 }}
              className="glass flex h-full w-full flex-col items-start gap-2 rounded-3xl p-4 text-left focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <starter.icon className="size-5" aria-hidden="true" />
              <span className="text-sm font-medium sm:text-base">{starter.title}</span>
              <span className="text-xs text-muted-foreground sm:text-sm">{starter.prompt}</span>
            </motion.button>
          </motion.li>
        ))}
      </motion.ul>
    </div>
  );
}
