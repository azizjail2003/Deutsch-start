import { allCards } from "@/data/flashcards";
import type { CardTranslationMap } from "../types";

// English is the source language, so its map is derived from the authored cards.
// Keeping it in the same locale-map shape lets every locale go through one API.
export const enFlashcardTranslations: CardTranslationMap = Object.fromEntries(
  allCards.map((card) => [
    card.id,
    {
      en: card.en,
      ...(card.exampleEn ? { exampleEn: card.exampleEn } : {}),
      ...(card.note ? { note: card.note } : {}),
    },
  ]),
);