import type { CardTranslationMap } from "../types";
import { a1Part1 } from "./flashcards-a1-1";
import { a1Part2 } from "./flashcards-a1-2";
import { a1Part3 } from "./flashcards-a1-3";
import { a1Part4 } from "./flashcards-a1-4";
import { a2Part1 } from "./flashcards-a2-1";
import { a2Part2 } from "./flashcards-a2-2";
import { b1Cards } from "./flashcards-b1";

export const zhCNFlashcardTranslations: CardTranslationMap = {
  ...a1Part1,
  ...a1Part2,
  ...a1Part3,
  ...a1Part4,
  ...a2Part1,
  ...a2Part2,
  ...b1Cards,
};