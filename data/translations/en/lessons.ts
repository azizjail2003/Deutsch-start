import { lessons } from "@/data/german";
import type { LessonTranslationMap } from "../types";

export const enLessonTranslations: LessonTranslationMap = Object.fromEntries(
  lessons.map((lesson) => [
    lesson.id,
    { title: lesson.title, grammar: lesson.grammar, vocabulary: lesson.vocabulary },
  ]),
);