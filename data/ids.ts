export function lessonId(level: string, lesson: number): string {
  return `${level.toLowerCase()}-lesson-${String(lesson).padStart(3, "0")}`;
}

export function cardId(card: { level: string; lesson: number; deckIndex: number }): string {
  return `${card.level}-${card.lesson}-${card.deckIndex}`;
}