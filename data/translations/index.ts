import { lessons, levels, resources, skills, type Level, type Lesson, type Resource, type Skill } from "../german";
import { allCards, type Flashcard } from "../flashcards";
import { VERB_PARADIGMS } from "../conjugation";
import { lessonId as makeLessonId } from "../ids";
import type { Locale } from "@/lib/i18n/types";
import type {
  CardTranslation,
  CardTranslationMap,
  ConjugationTranslation,
  ConjugationTranslationMap,
  LessonTranslation,
  LessonTranslationMap,
  LevelTranslation,
  ResourceTranslation,
  SkillTranslation,
} from "./types";

import { enLessonTranslations } from "./en/lessons";
import { enFlashcardTranslations } from "./en/flashcards";
import { enConjugationTranslations } from "./en/conjugation";
import { enLevelTranslations, enResourceTranslations, enSkillTranslations } from "./en/catalog";
import { zhCNLessonTranslations } from "./zh-CN/lessons";
import { zhCNFlashcardTranslations } from "./zh-CN/flashcards";
import { zhCNConjugationTranslations } from "./zh-CN/conjugation";
import { zhCNLevelTranslations, zhCNResourceTranslations, zhCNSkillTranslations } from "./zh-CN/catalog";

const lessonMaps: Record<Locale, LessonTranslationMap> = {
  en: enLessonTranslations,
  "zh-CN": zhCNLessonTranslations,
};

const cardMaps: Record<Locale, CardTranslationMap> = {
  en: enFlashcardTranslations,
  "zh-CN": zhCNFlashcardTranslations,
};

const conjugationMaps: Record<Locale, ConjugationTranslationMap> = {
  en: enConjugationTranslations,
  "zh-CN": zhCNConjugationTranslations,
};

const levelMaps: Record<Locale, Record<string, LevelTranslation>> = {
  en: enLevelTranslations,
  "zh-CN": zhCNLevelTranslations,
};

const skillMaps: Record<Locale, Record<string, SkillTranslation>> = {
  en: enSkillTranslations,
  "zh-CN": zhCNSkillTranslations,
};

const resourceMaps: Record<Locale, Record<string, ResourceTranslation>> = {
  en: enResourceTranslations,
  "zh-CN": zhCNResourceTranslations,
};

const warned = new Set<string>();

function warnMissing(kind: string, locale: Locale, id: string): void {
  if (locale === "en" || process.env.NODE_ENV === "production") return;
  const key = `${kind}:${locale}:${id}`;
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(`[i18n] Missing ${kind} translation for "${id}" in "${locale}" — showing English fallback.`);
}

function localizeLessonWithFallback(locale: Locale, id: string, fallback: LessonTranslation): LessonTranslation {
  if (locale === "en") return fallback;
  const translated = lessonMaps[locale][id];
  if (!translated) {
    warnMissing("lesson", locale, id);
    return fallback;
  }
  const en = lessonMaps.en[id] ?? fallback;
  const result: LessonTranslation = {
    title: translated.title || en.title,
    grammar: translated.grammar || en.grammar,
    vocabulary: translated.vocabulary || en.vocabulary,
  };
  if (!translated.title || !translated.grammar || !translated.vocabulary) warnMissing("lesson", locale, id);
  return result;
}

export function localizeLesson(locale: Locale, lesson: Lesson): Lesson {
  const translation = localizeLessonWithFallback(locale, lesson.id, {
    title: lesson.title,
    grammar: lesson.grammar,
    vocabulary: lesson.vocabulary,
  });
  return { ...lesson, ...translation };
}

export function getLocalizedLessons(locale: Locale): Lesson[] {
  return lessons.map((lesson) => localizeLesson(locale, lesson));
}

export function localizedLessonTitle(
  locale: Locale,
  level: string,
  lessonNumber: number,
  fallbackTitle: string,
): string {
  const id = makeLessonId(level, lessonNumber);
  const base = lessonMaps.en[id]?.title ?? fallbackTitle;
  const fallback = { title: base, grammar: "", vocabulary: "" };
  const translated = localizeLessonWithFallback(locale, id, fallback);
  return translated.title || fallbackTitle;
}

export type TranslatableCard = Pick<Flashcard, "en" | "exampleEn" | "note"> & { id: string };

export function getCardTranslation(
  locale: Locale,
  card: TranslatableCard,
): CardTranslation {
  const base: CardTranslation = {
    en: card.en,
    ...(card.exampleEn !== undefined ? { exampleEn: card.exampleEn } : {}),
    ...(card.note !== undefined ? { note: card.note } : {}),
  };
  if (locale === "en") return base;

  const translated = cardMaps[locale][card.id];
  if (!translated) {
    warnMissing("card", locale, card.id);
    return base;
  }
  if (card.exampleEn !== undefined && !translated.exampleEn) warnMissing("card example", locale, card.id);
  if (card.note !== undefined && !translated.note) warnMissing("card note", locale, card.id);

  return {
    en: translated.en || base.en,
    ...(card.exampleEn !== undefined
      ? { exampleEn: translated.exampleEn || base.exampleEn }
      : translated.exampleEn !== undefined
        ? { exampleEn: translated.exampleEn }
        : {}),
    ...(card.note !== undefined
      ? { note: translated.note || base.note }
      : translated.note !== undefined
        ? { note: translated.note }
        : {}),
  };
}

export function cardMeaning(locale: Locale, card: TranslatableCard): string {
  return getCardTranslation(locale, card).en;
}

export function cardExampleTranslation(locale: Locale, card: TranslatableCard): string | undefined {
  return getCardTranslation(locale, card).exampleEn;
}

export function cardNoteTranslation(locale: Locale, card: TranslatableCard): string | undefined {
  return getCardTranslation(locale, card).note;
}

export function getConjugationTranslation(
  locale: Locale,
  infinitive: string,
  fallback: { en: string; hint?: string },
): ConjugationTranslation {
  if (locale === "en") return fallback;
  const translated = conjugationMaps[locale][infinitive];
  if (!translated) {
    warnMissing("conjugation", locale, infinitive);
    return fallback;
  }
  if (fallback.hint && !translated.hint) warnMissing("conjugation hint", locale, infinitive);
  return {
    en: translated.en || fallback.en,
    ...(fallback.hint || translated.hint
      ? { hint: translated.hint || fallback.hint }
      : {}),
  };
}

export function getLocalizedLevels(locale: Locale): Level[] {
  return levels.map((level) => {
    if (locale === "en") return level;
    const translated = levelMaps[locale][level.id];
    if (!translated) {
      warnMissing("level", locale, level.id);
      return level;
    }
    return { ...level, ...translated };
  });
}

export function getLocalizedSkills(locale: Locale): Skill[] {
  return skills.map((skill) => {
    if (locale === "en") return skill;
    const translated = skillMaps[locale][skill.id];
    if (!translated) {
      warnMissing("skill", locale, skill.id);
      return skill;
    }
    return { ...skill, ...translated };
  });
}

export function getLocalizedResources(locale: Locale): Resource[] {
  return resources.map((resource) => {
    if (locale === "en") return resource;
    const translated = resourceMaps[locale][resource.id];
    if (!translated) {
      warnMissing("resource", locale, resource.id);
      return resource;
    }
    return { ...resource, ...translated };
  });
}

/** Lookup tables used by the runtime completeness check. */
export const translationTables = {
  lessons: lessonMaps,
  cards: cardMaps,
  conjugations: conjugationMaps,
  levels: levelMaps,
  skills: skillMaps,
  resources: resourceMaps,
  sourceIds: {
    lessons: lessons.map((lesson) => lesson.id),
    cards: allCards.map((card) => card.id),
    conjugations: VERB_PARADIGMS.map((verb) => verb.infinitive),
    levels: levels.map((level) => level.id),
    skills: skills.map((skill) => skill.id),
    resources: resources.map((resource) => resource.id),
  },
};