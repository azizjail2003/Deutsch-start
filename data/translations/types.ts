export type LessonTranslation = {
  title: string;
  grammar: string;
  vocabulary: string;
};

export type CardTranslation = {
  en: string;
  exampleEn?: string;
  note?: string;
};

export type ConjugationTranslation = {
  en: string;
  hint?: string;
};

export type LevelTranslation = {
  tag: string;
  blurb: string;
  focus: string;
};

export type SkillTranslation = {
  name: string;
  tagline: string;
};

export type ResourceTranslation = {
  name: string;
  description: string;
};

export type LessonTranslationMap = Record<string, LessonTranslation>;
export type CardTranslationMap = Record<string, CardTranslation>;
export type ConjugationTranslationMap = Record<string, ConjugationTranslation>;