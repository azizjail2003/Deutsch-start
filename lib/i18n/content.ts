import type { UiKey, TranslateVars } from "./index";
import type { CardType } from "@/data/flashcards";

type T = (key: UiKey, vars?: TranslateVars) => string;
type PlanTrackId = "a1-30" | "ab1-90" | "ab1-180";

const CARD_TYPE_KEYS: Record<CardType, UiKey> = {
  noun: "practice.types.noun",
  verb: "practice.types.verb",
  phrase: "practice.types.phrase",
  adjective: "practice.types.adjective",
  adverb: "practice.types.adverb",
  number: "practice.types.number",
  pronoun: "practice.types.pronoun",
  question: "practice.types.question",
  article: "practice.types.article",
  other: "practice.types.other",
};

export function cardTypeLabel(t: T, type: CardType): string {
  return t(CARD_TYPE_KEYS[type] ?? "practice.types.other");
}

const BADGE_KEYS: Record<string, { name: UiKey; hint: UiKey }> = {
  "first-session": { name: "badges.firstSession.name", hint: "badges.firstSession.hint" },
  "fifty-known": { name: "badges.fiftyKnown.name", hint: "badges.fiftyKnown.hint" },
  "hundred-known": { name: "badges.hundredKnown.name", hint: "badges.hundredKnown.hint" },
  "streak-7": { name: "badges.streak7.name", hint: "badges.streak7.hint" },
  "a1-cleared": { name: "badges.a1Cleared.name", hint: "badges.a1Cleared.hint" },
  "xp-1000": { name: "badges.xp1000.name", hint: "badges.xp1000.hint" },
};

export function badgeCopy(t: T, badge: { id: string; name: string; hint: string }): { name: string; hint: string } {
  const keys = BADGE_KEYS[badge.id];
  if (!keys) return { name: badge.name, hint: badge.hint };
  return { name: t(keys.name), hint: t(keys.hint) };
}

export function badgeName(t: T, id: string, fallback: string): string {
  const keys = BADGE_KEYS[id];
  return keys ? t(keys.name) : fallback;
}

const TRACK_KEYS: Record<PlanTrackId, { name: UiKey; blurb: UiKey; pace: UiKey; time: UiKey }> = {
  "a1-30": { name: "plan.trackA1Name", blurb: "plan.trackA1Blurb", pace: "plan.trackA1Pace", time: "plan.trackA1Time" },
  "ab1-90": { name: "plan.track90Name", blurb: "plan.track90Blurb", pace: "plan.track90Pace", time: "plan.track90Time" },
  "ab1-180": { name: "plan.track180Name", blurb: "plan.track180Blurb", pace: "plan.track180Pace", time: "plan.track180Time" },
};

export function trackCopy(t: T, trackId: string): { name: string; blurb: string; pace: string; time: string } {
  const keys = TRACK_KEYS[trackId as PlanTrackId];
  if (!keys) return { name: trackId, blurb: "", pace: "", time: "" };
  return { name: t(keys.name), blurb: t(keys.blurb), pace: t(keys.pace), time: t(keys.time) };
}