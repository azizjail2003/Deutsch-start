import { VERB_PARADIGMS } from "@/data/conjugation";
import type { ConjugationTranslationMap } from "../types";

export const enConjugationTranslations: ConjugationTranslationMap = Object.fromEntries(
  VERB_PARADIGMS.map((verb) => [
    verb.infinitive,
    { en: verb.en, ...(verb.hint ? { hint: verb.hint } : {}) },
  ]),
);