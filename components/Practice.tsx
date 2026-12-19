"use client";

import {
  ArrowRight, Award, Check, ChevronLeft, Ear, Flame, Keyboard, Languages, Layers, ListChecks,
  Lock, Minus, Plus, Quote, Repeat, RotateCcw, Shuffle, Sparkles, Star, Target, Trophy, Volume2, X, Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { allCards, articleOf, clozeFor, deckIndexOf, FlashcardWithMeta, GermanLevel, headword, totalDecks } from "@/data/flashcards";
import { buildConjugationCards, CONJUGABLE_INFINITIVES } from "@/data/conjugation";
import {
  addSessionBonus, BADGES, deckAtIndex, distractorsFor, dueReviewCount, earnedBadgeIds,
  levelsIn, loadPracticeState, MARK_RELEASE_BOX, masteryOf, playEffect, practiceStreak, PracticeState,
  primeSpeech, recordResult, savePracticeState, selectSession, speakGerman, summarize, toggleMarked, unlockedCards,
} from "@/lib/practice";
import { useI18n } from "@/lib/i18n/context";
import type { TranslateVars, UiKey } from "@/lib/i18n";
import { badgeCopy, badgeName, cardTypeLabel } from "@/lib/i18n/content";
import {
  cardMeaning, getCardTranslation, getConjugationTranslation, localizedLessonTitle,
} from "@/data/translations";

type TFunction = (key: UiKey, vars?: TranslateVars) => string;
type Mode = "flashcards" | "choice" | "type" | "articles" | "listen" | "match" | "cloze" | "dictation" | "conjugate";

const MODES: { id: Mode; icon: typeof Layers; beta?: boolean }[] = [
  { id: "flashcards", icon: Layers },
  { id: "choice", icon: ListChecks },
  { id: "type", icon: Keyboard },
  { id: "conjugate", icon: Repeat, beta: true },
  { id: "cloze", icon: Quote },
  { id: "dictation", icon: Ear },
  { id: "articles", icon: Languages },
  { id: "listen", icon: Volume2 },
  { id: "match", icon: Shuffle },
];

const modeLabel = (t: TFunction, id: Mode) => t(`practice.modes.${id}.label`);
const modeBlurb = (t: TFunction, id: Mode) => t(`practice.modes.${id}.blurb`);

const SESSION_SIZE = 12;
const MATCH_GROUP = 5;
// Exercise types offered in the custom mix. Card-by-card modes interleave;
// "match" can't (it's a whole-board game) so it runs as a round at the end.
const MIXABLE: Mode[] = ["flashcards", "choice", "type", "conjugate", "cloze", "dictation", "articles", "listen", "match"];

// A snapshot of an in-progress session, saved so leaving Practice (or closing
// the tab) mid-session offers a "Continue" instead of losing your place.
const ACTIVE_SESSION_KEY = "deutsch-start-active-session";
type SessionSnapshot = {
  mode: Mode;
  sessionModes: Mode[] | null;
  cards: FlashcardWithMeta[];
  index: number;
  correctCount: number;
  wrongCards: FlashcardWithMeta[];
  answered: string[];
  exited?: boolean; // true once the learner pressed Exit — pause, don't auto-resume
};
function loadSnapshot(): SessionSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as SessionSnapshot;
    if (!snap.cards?.length || snap.index >= snap.cards.length) return null;
    return snap;
  } catch { return null; }
}
function clearSnapshot() {
  try { window.localStorage.removeItem(ACTIVE_SESSION_KEY); } catch { /* ignore */ }
}

function normalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ") // drop disambiguation labels like "(Plural)", "(formell)"
    .replace(/^(der|die|das)\s+/, "")
    .replace(/[.,!?;:()„“"…]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
}

function looseNormalize(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ") // drop disambiguation labels like "(Plural)", "(formell)"
    .replace(/^(der|die|das)\s+/, "")
    .replace(/[.,!?;:()„“"'…-]/g, "")
    .replace(/\s+/g, "")
    .replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "s")
    .replace(/(.)\1+/g, "$1");
}

function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const curr = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[n];
}

function evaluateTyped(typed: string, card: FlashcardWithMeta): { correct: boolean; exact: boolean } {
  const answer = typed.trim();
  if (!answer) return { correct: false, exact: false };
  const targets = [headword(card), card.de];
  const exactNorm = normalize(answer);
  if (targets.some((t) => normalize(t) === exactNorm)) return { correct: true, exact: true };
  const loose = looseNormalize(answer);
  for (const target of targets) {
    const lt = looseNormalize(target);
    if (loose === lt) return { correct: true, exact: false };
    const tolerance = lt.length >= 8 ? 2 : lt.length >= 4 ? 1 : 0;
    if (tolerance > 0 && editDistance(loose, lt) <= tolerance) return { correct: true, exact: false };
  }
  return { correct: false, exact: false };
}

function shuffleArray<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ---------------------------------------------------------------------------
// Match game
// ---------------------------------------------------------------------------
function MatchGame({ cards, onResult, onDone }: {
  cards: FlashcardWithMeta[];
  onResult: (id: string, correct: boolean) => void;
  onDone: () => void;
}) {
  const { t, locale } = useI18n();
  const groups = useMemo(() => {
    const chunks: FlashcardWithMeta[][] = [];
    for (let i = 0; i < cards.length; i += MATCH_GROUP) chunks.push(cards.slice(i, i + MATCH_GROUP));
    return chunks;
  }, [cards]);
  const [groupIndex, setGroupIndex] = useState(0);
  const group = groups[groupIndex] ?? [];
  const left = useMemo(() => shuffleArray(group), [group]);
  const right = useMemo(() => shuffleArray(group), [group]);
  const [pickedDe, setPickedDe] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrongFlash, setWrongFlash] = useState<string | null>(null);
  const missedRef = useRef<Set<string>>(new Set());

  useEffect(() => { setPickedDe(null); setMatched(new Set()); missedRef.current = new Set(); }, [groupIndex]);

  const finishGroup = () => {
    group.forEach((card) => onResult(card.id, !missedRef.current.has(card.id)));
    if (groupIndex + 1 < groups.length) { playEffect("achievement"); setGroupIndex(groupIndex + 1); }
    else onDone(); // last group → the session-finish sound plays instead
  };

  const onPickEnglish = (card: FlashcardWithMeta) => {
    if (!pickedDe || matched.has(card.id)) return;
    if (pickedDe === card.id) {
      playEffect("correct");
      const next = new Set(matched); next.add(card.id);
      setMatched(next); setPickedDe(null);
      if (next.size === group.length) window.setTimeout(finishGroup, 450);
    } else {
      playEffect("wrong");
      missedRef.current.add(card.id);
      missedRef.current.add(pickedDe);
      setWrongFlash(card.id);
      window.setTimeout(() => setWrongFlash(null), 450);
      setPickedDe(null);
    }
  };

  return (
    <div className="match-game">
      <p className="match-hint">{t("practice.matchHint")}</p>
      <div className="match-columns">
        <div className="match-col">
          {left.map((card) => (
            <button
              key={`de-${card.id}`}
              className={`match-tile ${matched.has(card.id) ? "matched" : ""} ${pickedDe === card.id ? "picked" : ""}`}
              disabled={matched.has(card.id)}
              onClick={() => setPickedDe(card.id)}
            >
              {card.de}
            </button>
          ))}
        </div>
        <div className="match-col">
          {right.map((card) => (
            <button
              key={`en-${card.id}`}
              className={`match-tile ${matched.has(card.id) ? "matched" : ""} ${wrongFlash === card.id ? "wrong" : ""}`}
              disabled={matched.has(card.id)}
              onClick={() => onPickEnglish(card)}
            >
              {cardMeaning(locale, card)}
            </button>
          ))}
        </div>
      </div>
      <div className="match-progress">{t("practice.matchProgress", { current: groupIndex + 1, total: groups.length })}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Single-card exercises
// ---------------------------------------------------------------------------
function CardExercise({ card, mode, pool, onResult, onNext, isLast }: {
  card: FlashcardWithMeta;
  mode: Mode;
  pool: FlashcardWithMeta[];
  onResult: (correct: boolean) => void;
  onNext: () => void;
  isLast: boolean;
}) {
  const { t, locale } = useI18n();
  const [flipped, setFlipped] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [outcome, setOutcome] = useState<boolean | null>(null);
  const [typedExact, setTypedExact] = useState(true);
  const inputRef = useRef<HTMLInputElement>(null);

  // Snapshot cards may still carry the English `en` field from an earlier session.
  // Always derive the displayed meaning from the stable card id + active locale.
  const translation = useMemo(
    () => (card.conj ? null : getCardTranslation(locale, card)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [card.id, card.en, card.exampleEn, card.note, card.conj, locale],
  );
  const meaning = translation?.en ?? "";
  const conjTranslation = card.conj
    ? getConjugationTranslation(locale, card.conj.infinitive, {
        en: card.conj.en,
        ...(card.conj.hint ? { hint: card.conj.hint } : {}),
      })
    : null;

  useEffect(() => {
    setFlipped(false); setPicked(null); setTyped(""); setRevealed(false); setOutcome(null); setTypedExact(true);
    if (mode === "listen" || mode === "dictation") speakGerman(card.de);
    if (mode === "type" || mode === "cloze" || mode === "dictation" || mode === "conjugate") window.setTimeout(() => inputRef.current?.focus(), 50);
  }, [card.id, mode]);

  const options = useMemo(() => {
    if (mode === "choice" || mode === "listen") {
      return shuffleArray([meaning, ...distractorsFor(card, pool, "en", 3, (c) => cardMeaning(locale, c))]);
    }
    return [];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id, mode, pool, meaning, locale]);

  const settle = (correct: boolean) => {
    if (revealed) return;
    setOutcome(correct); setRevealed(true); onResult(correct);
  };

  const article = articleOf(card);

  // Keyboard-first drilling: 1–9 pick options, Space flips a flashcard,
  // 1/2 rate it, R (or Space in listening) replays the audio.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA";
      if ((mode === "listen" || mode === "dictation") && (e.key === "r" || e.key === "R") && !typing) {
        e.preventDefault(); speakGerman(card.de); return;
      }
      if (mode === "listen" && e.key === " " && !typing) { e.preventDefault(); speakGerman(card.de); return; }
      if (revealed) return; // after reveal, the autofocused Next button takes Enter
      if ((mode === "choice" || mode === "listen") && /^[1-9]$/.test(e.key)) {
        const i = Number(e.key) - 1;
        if (i < options.length) { e.preventDefault(); setPicked(options[i]); settle(options[i] === meaning); }
      } else if (mode === "articles" && /^[1-3]$/.test(e.key)) {
        const a = (["der", "die", "das"] as const)[Number(e.key) - 1];
        e.preventDefault(); setPicked(a); settle(a === article);
      } else if (mode === "flashcards" && !typing) {
        if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!flipped) setFlipped(true); }
        else if (flipped && e.key === "1") { e.preventDefault(); settle(false); }
        else if (flipped && e.key === "2") { e.preventDefault(); settle(true); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, revealed, flipped, options, card.id, article, meaning]);

  const renderBody = () => {
    if (mode === "flashcards") {
      return (
        <>
          <button className={`flip-card ${flipped ? "flipped" : ""}`} onClick={() => setFlipped((f) => !f)}>
            <div className="flip-inner">
              <div className="flip-face front">
                <span className="flip-label">{t("practice.flipLabelGerman")}</span>
                <strong>{card.de}</strong>
                {card.plural && card.type === "noun" && <small>{t("practice.pluralPrefix")}{card.plural}</small>}
                <span className="flip-tap">{t("practice.tapToFlip")}</span>
              </div>
              <div className="flip-face back">
                <span className="flip-label">{t("practice.flipLabelMeaning")}</span>
                <strong>{meaning}</strong>
                {card.example && <small>{card.example}</small>}
                {card.example && translation?.exampleEn && <em>{translation.exampleEn}</em>}
              </div>
            </div>
          </button>
          <button className="audio-button" onClick={(e) => { e.stopPropagation(); speakGerman(card.de); }}>
            <Volume2 size={16} /> {t("practice.hearIt")}
          </button>
          {!revealed ? (
            <div className="self-rate">
              <button className="rate again" onClick={() => settle(false)}><RotateCcw size={16} /> {t("practice.stillLearning")}</button>
              <button className="rate got" onClick={() => settle(true)}><Check size={16} /> {t("practice.knewIt")}</button>
            </div>
          ) : null}
        </>
      );
    }

    if (mode === "choice" || mode === "listen") {
      return (
        <>
          {mode === "listen" ? (
            <div className="listen-prompt">
              <button className="audio-button big" onClick={() => speakGerman(card.de)}><Volume2 size={22} /> {t("practice.playWord")}</button>
              <span className="listen-hint">{t("practice.whatDoesItMean")}</span>
            </div>
          ) : (
            <div className="prompt-word">
              <span className="flip-label">{t("practice.flipLabelGerman")}</span>
              <strong>{card.de}</strong>
              <button className="audio-button" onClick={() => speakGerman(card.de)}><Volume2 size={15} /> {t("practice.hearIt")}</button>
            </div>
          )}
          <div className="option-grid">
            {options.map((option, i) => {
              const isCorrect = option === meaning;
              const state = revealed ? (isCorrect ? "correct" : option === picked ? "wrong" : "dim") : "";
              return (
                <button
                  key={option}
                  className={`option ${state}`}
                  disabled={revealed}
                  onClick={() => { setPicked(option); settle(isCorrect); }}
                >
                  <span className="opt-key" aria-hidden="true">{i + 1}</span>{option}
                </button>
              );
            })}
          </div>
          {revealed && mode === "listen" && <p className="reveal-line">{card.de} — {meaning}</p>}
        </>
      );
    }

    if (mode === "type") {
      const check = () => {
        const { correct, exact } = evaluateTyped(typed, card);
        setTypedExact(exact);
        settle(correct);
      };
      return (
        <>
          <div className="prompt-word">
            <span className="flip-label">{t("practice.flipLabelMeaning")}</span>
            <strong>{meaning}</strong>
            {card.type === "noun" && <small>{t("practice.typeNounHint")}</small>}
          </div>
          <form
            className="type-row"
            onSubmit={(e) => { e.preventDefault(); if (!revealed) check(); else onNext(); }}
          >
            <input
              ref={inputRef}
              value={typed}
              disabled={revealed}
              placeholder={t("practice.typeInGerman")}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
            {!revealed && <button type="submit" className="check-button">{t("practice.check")}</button>}
          </form>
          {revealed && (
            <p className={`reveal-line ${outcome ? "ok" : "no"}`}>
              {outcome ? (typedExact ? t("practice.correctPrefix") : t("practice.closeEnoughPrefix")) : t("practice.answerPrefix")} <strong>{card.de}</strong>
              {card.plural && card.type === "noun" ? ` · ${card.plural}` : ""}
            </p>
          )}
        </>
      );
    }

    if (mode === "articles") {
      return (
        <>
          <div className="prompt-word">
            <span className="flip-label">{t("practice.whichArticle")}</span>
            <strong>___ {headword(card)}</strong>
            <small>{meaning}</small>
          </div>
          <div className="article-row">
            {(["der", "die", "das"] as const).map((a, i) => {
              const isCorrect = a === article;
              const state = revealed ? (isCorrect ? "correct" : a === picked ? "wrong" : "dim") : "";
              return (
                <button key={a} className={`article-choice ${state}`} disabled={revealed} onClick={() => { setPicked(a); settle(isCorrect); }}>
                  <span className="opt-key" aria-hidden="true">{i + 1}</span>{a}
                </button>
              );
            })}
          </div>
          {revealed && (
            <p className={`reveal-line ${outcome ? "ok" : "no"}`}>
              {article} {headword(card)}{card.plural ? ` · ${card.plural}` : ""}
            </p>
          )}
        </>
      );
    }

    if (mode === "cloze") {
      const cloze = clozeFor(card);
      const check = () => { const { correct, exact } = evaluateTyped(typed, card); setTypedExact(exact); settle(correct); };
      return (
        <>
          <div className="prompt-word">
            <span className="flip-label">{t("practice.fillGap")}</span>
            <strong className="cloze-sentence">{cloze ? cloze.sentence : card.de}</strong>
            <small>{translation?.exampleEn ?? meaning}</small>
          </div>
          <form className="type-row" onSubmit={(e) => { e.preventDefault(); if (!revealed) check(); else onNext(); }}>
            <input ref={inputRef} value={typed} disabled={revealed} placeholder={t("practice.typeMissingWord")} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} />
            {!revealed && <button type="submit" className="check-button">{t("practice.check")}</button>}
          </form>
          {revealed && (
            <p className={`reveal-line ${outcome ? "ok" : "no"}`}>
              {outcome ? (typedExact ? t("practice.correctPrefix") : t("practice.closePrefix")) : t("practice.answerPrefix")}<strong>{cloze ? cloze.answer : card.de}</strong>
            </p>
          )}
        </>
      );
    }

    if (mode === "conjugate" && card.conj) {
      const cj = card.conj;
      // Conjugation is graded strictly: ä ≠ a, so "fahrt" is wrong for "fährt".
      const check = () => settle(normalize(typed) === normalize(card.de));
      return (
        <>
          <div className="prompt-word conj-prompt">
            <span className="flip-label">{t("practice.conjugateLabel", { meaning: conjTranslation?.en ?? cj.en })}</span>
            <strong>{cj.infinitive}</strong>
            <small className="conj-person">{cj.person} …</small>
            {(conjTranslation?.hint ?? cj.hint) && <small className="conj-hint">{conjTranslation?.hint ?? cj.hint}</small>}
          </div>
          <form className="type-row" onSubmit={(e) => { e.preventDefault(); if (!revealed) check(); else onNext(); }}>
            <input ref={inputRef} value={typed} disabled={revealed} placeholder={`${cj.person} …`} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} />
            {!revealed && <button type="submit" className="check-button">{t("practice.check")}</button>}
          </form>
          {revealed && (
            <p className={`reveal-line ${outcome ? "ok" : "no"}`}>
              {outcome ? t("practice.correctPrefix") : t("practice.answerPrefix")}<strong>{cj.person} {card.de}</strong>
            </p>
          )}
        </>
      );
    }

    if (mode === "dictation") {
      const check = () => { const { correct, exact } = evaluateTyped(typed, card); setTypedExact(exact); settle(correct); };
      return (
        <>
          <div className="listen-prompt">
            <button className="audio-button big" onClick={() => speakGerman(card.de)}><Volume2 size={22} /> {t("practice.playAgain")}</button>
            <span className="listen-hint">{t("practice.typeWhatYouHear")}</span>
          </div>
          <form className="type-row" onSubmit={(e) => { e.preventDefault(); if (!revealed) check(); else onNext(); }}>
            <input ref={inputRef} value={typed} disabled={revealed} placeholder={t("practice.typeInGerman")} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false} />
            {!revealed && <button type="submit" className="check-button">{t("practice.check")}</button>}
          </form>
          {revealed && (
            <p className={`reveal-line ${outcome ? "ok" : "no"}`}>
              {outcome ? (typedExact ? t("practice.correctPrefix") : t("practice.closeDictationPrefix")) : t("practice.answerPrefix")}<strong>{card.de}</strong> — {meaning}
            </p>
          )}
        </>
      );
    }
    return null;
  };

  return (
    <div className={`exercise ${revealed ? (outcome ? "is-correct" : "is-wrong") : ""}`}>
      <div className="exercise-meta">
        <span className="lesson-chip">{t("practice.lessonChip", { level: card.level, lesson: card.lesson })}</span>
        <span className="type-chip">{cardTypeLabel(t, card.type)}</span>
      </div>
      {renderBody()}
      {!revealed && (() => {
        const hint =
          mode === "flashcards" ? t("practice.hintFlashcards")
          : mode === "choice" ? t("practice.hintChoice")
          : mode === "listen" ? t("practice.hintListen")
          : mode === "articles" ? t("practice.hintArticles")
          : mode === "dictation" ? t("practice.hintDictation")
          : t("practice.hintDefault");
        return <p className="kbd-hint" aria-hidden="true"><Keyboard size={13} /> {hint}</p>;
      })()}
      {revealed && (
        <button className="next-button" onClick={onNext} autoFocus>
          {isLast ? t("practice.finish") : t("practice.next")} <ArrowRight size={17} />
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Practice (embedded as a page section)
// ---------------------------------------------------------------------------
export default function Practice({ focus, onFocusHandled, planIndex, reviewSignal }: {
  focus?: { level: GermanLevel; lesson: number } | null;
  onFocusHandled?: () => void;
  planIndex?: number;
  reviewSignal?: number;
}) {
  const { t, locale, formatNumber } = useI18n();
  const [state, setState] = useState<PracticeState>(loadPracticeState);
  const [scope, setScope] = useState<"all" | GermanLevel>("all");
  const [weakOnly, setWeakOnly] = useState(false);
  const [mode, setMode] = useState<Mode | null>(null);
  const [session, setSession] = useState<FlashcardWithMeta[] | null>(null);
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCards, setWrongCards] = useState<FlashcardWithMeta[]>([]);
  const [done, setDone] = useState(false);
  const [sessionModes, setSessionModes] = useState<Mode[] | null>(null);
  const [mixOpen, setMixOpen] = useState(false);
  const [mixSelected, setMixSelected] = useState<Set<Mode>>(() => new Set<Mode>(MIXABLE));
  const [mixCount, setMixCount] = useState(12);
  const [lessonFilter, setLessonFilter] = useState<{ level: GermanLevel; lesson: number } | null>(null);
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [resumable, setResumable] = useState<SessionSnapshot | null>(null);
  // A bonus "match pairs" round that plays after the card-by-card part of a mix.
  const [mixMatchCards, setMixMatchCards] = useState<FlashcardWithMeta[] | null>(null);
  const [mixMatchPhase, setMixMatchPhase] = useState(false);
  const streakRef = useRef(0);
  const toastIdRef = useRef(0);
  // Cards already scored this session — so stepping Back and re-answering a card
  // reviews it without counting twice.
  const answeredRef = useRef<Set<string>>(new Set());

  const pushToast = (text: string) => {
    const id = ++toastIdRef.current;
    setToasts((list) => [...list, { id, text }]);
    window.setTimeout(() => setToasts((list) => list.filter((x) => x.id !== id)), 2600);
  };

  useEffect(() => { savePracticeState(state); }, [state]);
  // On return to Practice: jump straight back into an interrupted session
  // (switched tab / reloaded). If it was deliberately Exited, just offer the
  // Continue banner instead of forcing the learner back in.
  useEffect(() => {
    const snap = loadSnapshot();
    if (!snap) return;
    if (snap.exited) setResumable(snap);
    else applySnapshot(snap);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Continuously snapshot the live session so leaving mid-way can be resumed.
  useEffect(() => {
    if (session && mode && !done) {
      const snap: SessionSnapshot = {
        mode, sessionModes, cards: session, index, correctCount, wrongCards,
        answered: [...answeredRef.current], exited: false,
      };
      try { window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(snap)); } catch { /* ignore */ }
      setResumable(snap);
    }
  }, [session, mode, done, index, correctCount, wrongCards, sessionModes]);
  useEffect(() => {
    const onFirst = () => { primeSpeech(); window.removeEventListener("pointerdown", onFirst); };
    window.addEventListener("pointerdown", onFirst, { once: true });
    return () => window.removeEventListener("pointerdown", onFirst);
  }, []);
  useEffect(() => {
    if (done && session) {
      playEffect("finish");
      setState((s) => addSessionBonus(s, correctCount, session.length));
      const pct = Math.round((correctCount / session.length) * 100);
      pushToast(t("practice.toastSessionDone", { correct: correctCount, total: session.length, pct }));
      clearSnapshot(); setResumable(null); // a completed session is not resumable
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);
  // A lesson card asked to practise a specific lesson: unlock it and focus it.
  useEffect(() => {
    if (!focus) return;
    const idx = deckIndexOf(focus.level, focus.lesson);
    if (idx > 0) {
      setState((s) => (s.studiedUpTo != null && s.studiedUpTo < idx ? { ...s, studiedUpTo: idx } : s));
      setLessonFilter({ level: focus.level, lesson: focus.lesson });
      setScope("all");
      setSession(null); setMode(null); setDone(false);
    }
    onFocusHandled?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  // Manual slider overrides; otherwise follow the active study plan (if any);
  // otherwise the whole course.
  const upTo = state.studiedUpTo != null
    ? Math.min(Math.max(state.studiedUpTo, 0), totalDecks)
    : (planIndex ?? totalDecks);
  const all = state.studiedUpTo == null && planIndex == null;
  const allUnlocked = useMemo(() => unlockedCards(upTo), [upTo]);
  const unlockedLevels = useMemo(() => levelsIn(allUnlocked), [allUnlocked]);
  const scopedPool = useMemo(() => {
    if (lessonFilter) return allUnlocked.filter((c) => c.level === lessonFilter.level && c.lesson === lessonFilter.lesson);
    return scope === "all" ? allUnlocked : allUnlocked.filter((c) => c.level === scope);
  }, [allUnlocked, scope, lessonFilter]);
  const focusTitle = lessonFilter
    ? localizedLessonTitle(locale, lessonFilter.level, lessonFilter.lesson, scopedPool[0]?.lessonTitle ?? "")
    : "";
  // Synthetic conjugation prompts for the verbs unlocked in the current scope.
  const conjPool = useMemo(() => {
    const all = buildConjugationCards(allUnlocked);
    if (lessonFilter) return all.filter((c) => c.level === lessonFilter.level && c.lesson === lessonFilter.lesson);
    return scope === "all" ? all : all.filter((c) => c.level === scope);
  }, [allUnlocked, scope, lessonFilter]);
  // Custom-mix question count is bounded by how many cards the current scope offers.
  const maxMix = Math.max(1, scopedPool.length);
  const mixPresets = useMemo(() => [6, 12, 20, 30, 50].filter((n) => n < maxMix), [maxMix]);
  useEffect(() => { setMixCount((c) => Math.min(Math.max(1, c), maxMix)); }, [maxMix]);
  const summary = useMemo(() => summarize(allUnlocked, state.stats), [allUnlocked, state.stats]);
  const globalSummary = useMemo(() => summarize(allCards, state.stats), [state.stats]);
  const streakDays = practiceStreak(state.days);
  const dueCount = useMemo(() => dueReviewCount(allUnlocked, state.stats), [allUnlocked, state.stats]);
  const trickyCards = useMemo(() => allUnlocked.filter((c) => state.marked.includes(c.id)), [allUnlocked, state.marked]);
  // Every card whose most recent answer was wrong, across all past sessions — an
  // unresolved-mistakes deck that only clears a card once it's recalled correctly.
  const mistakeCards = useMemo(() => allUnlocked.filter((c) => state.stats[c.id]?.lastWrong), [allUnlocked, state.stats]);

  useEffect(() => {
    if (scope !== "all" && !unlockedLevels.includes(scope)) setScope("all");
  }, [scope, unlockedLevels]);

  // Detect and celebrate newly earned badges.
  useEffect(() => {
    const a1 = allCards.filter((c) => c.level === "A1");
    const a1Summary = summarize(a1, state.stats);
    const earned = earnedBadgeIds({
      knownCount: globalSummary.knownCount,
      a1Known: a1.length > 0 && a1Summary.knownCount === a1.length,
      streak: streakDays,
      sessions: state.sessions,
      xp: state.xp,
    });
    const fresh = earned.filter((id) => !state.badges.includes(id));
    if (fresh.length) {
      setState((s) => ({ ...s, badges: Array.from(new Set([...s.badges, ...fresh])) }));
      playEffect("achievement");
      fresh.forEach((id) => { const b = BADGES.find((x) => x.id === id); if (b) pushToast(t("practice.toastBadge", { badge: badgeName(t, b.id, b.name) })); });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.xp, state.sessions, state.stats, state.days]);

  // A "quizzable" card is a normal vocab item we can build a generated question
  // from. Reference cards — slash paradigms ("er/sie/es hat"), formulas
  // ("Partizip I = Infinitiv + -d") and bare affixes ("die Endung -st") — can't be
  // written and give themselves away in multiple choice, so they appear only as
  // flashcards.
  const quizzable = (c: FlashcardWithMeta) => {
    const h = headword(c);
    return !/[/=]/.test(h) && !/(^|\s)[-+]/.test(h);
  };
  const QUIZ_MODES: Mode[] = ["choice", "type", "dictation", "listen", "match"];
  const nounCount = scopedPool.filter((c) => articleOf(c) != null).length;
  const clozeCount = scopedPool.filter((c) => clozeFor(c) != null).length;
  const quizCount = scopedPool.filter(quizzable).length;
  const modeAvailable = (m: Mode): boolean => {
    if (m === "articles") return nounCount >= 1;
    if (m === "cloze") return clozeCount >= 1;
    if (m === "match") return quizCount >= 2;
    if (m === "choice" || m === "listen") return allUnlocked.length >= 2 && quizCount >= 1;
    if (m === "type" || m === "dictation") return quizCount >= 1;
    if (m === "conjugate") return conjPool.length >= 1;
    return scopedPool.length >= 1;
  };

  const startSession = (m: Mode, cardsOverride?: FlashcardWithMeta[], reviewOnly = false) => {
    primeSpeech();
    streakRef.current = 0;
    answeredRef.current = new Set();
    let base = cardsOverride ?? (reviewOnly ? allUnlocked : scopedPool);
    if (m === "conjugate" && !cardsOverride) base = conjPool;
    if (m === "articles") base = base.filter((c) => articleOf(c) != null);
    if (m === "cloze") base = base.filter((c) => clozeFor(c) != null);
    if (QUIZ_MODES.includes(m)) base = base.filter(quizzable);
    // Match shows bare word tiles, so two cards for the same word ("gut"/"gut",
    // "der"/"der (Dativ)") would be indistinguishable — keep one per word.
    if (m === "match") {
      const seen = new Set<string>();
      base = base.filter((c) => {
        const k = headword(c).toLowerCase().replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
        if (seen.has(k)) return false;
        seen.add(k); return true;
      });
    }
    const picked = cardsOverride
      ? cardsOverride
      : selectSession(base, state.stats, m === "match" ? Math.min(MATCH_GROUP * 2, base.length) : SESSION_SIZE, weakOnly && !reviewOnly, reviewOnly, state.marked);
    const cards = m === "match" ? shuffleArray(picked) : picked;
    if (!cards.length) return;
    setMixMatchCards(null); setMixMatchPhase(false);
    setSessionModes(null); setMode(m); setSession(cards); setIndex(0); setCorrectCount(0); setWrongCards([]); setDone(false);
  };

  const startTricky = () => {
    if (trickyCards.length) startSession("flashcards", shuffleArray(trickyCards).slice(0, SESSION_SIZE));
  };

  const startMistakes = () => {
    if (!mistakeCards.length) return;
    // Actively re-test misses in multiple choice when we can (fair now that
    // distractors are type-matched); fall back to flashcards for reference cards
    // that can't be quizzed.
    const quiz = mistakeCards.filter(quizzable);
    const useChoice = quiz.length >= 2 && allUnlocked.length >= 2;
    startSession(useChoice ? "choice" : "flashcards", shuffleArray(useChoice ? quiz : mistakeCards).slice(0, SESSION_SIZE));
  };

  // The Progress page can request a "review my weakest words" session.
  useEffect(() => {
    if (!reviewSignal) return;
    const weak = allUnlocked.filter((c) => { const s = state.stats[c.id]; return s && s.seen > 0 && (s.lastWrong || s.correct / s.seen < 0.6); });
    const pool = weak.length ? weak : allUnlocked.filter((c) => masteryOf(state.stats[c.id]) !== "known");
    if (pool.length) startSession("flashcards", shuffleArray(pool).slice(0, SESSION_SIZE));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewSignal]);

  const mixModeValid = (m: Mode, c: FlashcardWithMeta) => {
    if (m === "articles") return articleOf(c) != null;
    if (m === "cloze") return clozeFor(c) != null;
    if (m === "conjugate") return CONJUGABLE_INFINITIVES.has(headword(c).toLowerCase());
    if (m === "match") return false; // match runs as a whole-board round, not per card
    if (QUIZ_MODES.includes(m)) return quizzable(c);
    return true;
  };
  const toggleMix = (m: Mode) => setMixSelected((s) => { const n = new Set(s); if (n.has(m)) n.delete(m); else n.add(m); return n; });

  // Dedupe by word so match tiles aren't ambiguous; cap to a couple of groups.
  const matchRoundFrom = (cards: FlashcardWithMeta[]): FlashcardWithMeta[] | null => {
    const seen = new Set<string>();
    const uniq = cards.filter((c) => {
      if (!quizzable(c)) return false;
      const k = headword(c).toLowerCase().replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
      if (seen.has(k)) return false;
      seen.add(k); return true;
    });
    return uniq.length >= 2 ? shuffleArray(uniq).slice(0, MATCH_GROUP * 2) : null;
  };

  const startMix = () => {
    primeSpeech();
    streakRef.current = 0;
    answeredRef.current = new Set();
    const cards = selectSession(scopedPool, state.stats, mixCount, weakOnly, false, state.marked);
    if (!cards.length || mixSelected.size === 0) return;
    const chosen = [...mixSelected];
    const wantsMatch = chosen.includes("match");
    const perCard = chosen.filter((m) => m !== "match");

    // Only "conjugate" picked → run a pure conjugation session.
    if (!wantsMatch && perCard.length === 1 && perCard[0] === "conjugate") {
      setMixOpen(false); startSession("conjugate"); return;
    }
    // Only "match" picked → just run a match session.
    if (perCard.length === 0) {
      const mc = matchRoundFrom(cards);
      if (!mc) return;
      setMixMatchCards(null); setMixMatchPhase(false);
      setSessionModes(null); setMode("match"); setSession(mc); setIndex(0); setCorrectCount(0); setWrongCards([]); setDone(false); setMixOpen(false);
      return;
    }

    const modes = cards.map((c) => {
      const valid = perCard.filter((m) => mixModeValid(m, c));
      const poolM = valid.length ? valid : (["flashcards"] as Mode[]);
      return poolM[Math.floor(Math.random() * poolM.length)];
    });
    // Turn slots assigned "conjugate" into an actual conjugation prompt.
    const finalCards = cards.map((c, i) => {
      if (modes[i] !== "conjugate") return c;
      const forms = buildConjugationCards([c]);
      return forms.length ? forms[Math.floor(Math.random() * forms.length)] : c;
    });
    setMixMatchCards(wantsMatch ? matchRoundFrom(cards) : null);
    setMixMatchPhase(false);
    setSessionModes(modes); setMode("flashcards");
    setSession(finalCards); setIndex(0); setCorrectCount(0); setWrongCards([]); setDone(false); setMixOpen(false);
  };

  const handleResult = (id: string, correct: boolean) => {
    const firstTime = !answeredRef.current.has(id);
    if (firstTime) {
      answeredRef.current.add(id);
      // Detect a tricky word graduating: correct answer that reaches the release box.
      const released = correct && state.marked.includes(id) && (state.stats[id]?.box ?? 0) + 1 >= MARK_RELEASE_BOX;
      setState((s) => recordResult(s, id, correct));
      if (released) {
        const card = session?.find((c) => c.id === id);
        playEffect("achievement");
        pushToast(t("practice.toastMemorized", {
          word: card ? t("practice.toastMemorizedWord", { word: card.de }) : "",
        }));
      }
      if (correct) setCorrectCount((c) => c + 1);
      else {
        const card = session?.find((c) => c.id === id);
        if (card) setWrongCards((w) => (w.some((x) => x.id === id) ? w : [...w, card]));
      }
    }
    const activeMode = sessionModes ? sessionModes[index] : mode;
    if (activeMode !== "match") {
      playEffect(correct ? "correct" : "wrong");
      if (firstTime) {
        if (correct) {
          streakRef.current += 1;
          if (streakRef.current % 5 === 0) pushToast(t("practice.toastInARow", { count: streakRef.current }));
        } else {
          streakRef.current = 0;
        }
      }
    }
  };

  const next = () => {
    if (!session) return;
    if (index + 1 < session.length) setIndex(index + 1);
    else if (mixMatchCards && mixMatchCards.length >= 2 && !mixMatchPhase) {
      // Card-by-card part finished; play the bonus match round.
      clearSnapshot(); setResumable(null);
      setMixMatchPhase(true);
    } else setDone(true);
  };

  const prev = () => setIndex((i) => Math.max(0, i - 1));

  // Drop straight into a saved session (used on return and from the banner).
  const applySnapshot = (snap: SessionSnapshot) => {
    if (!snap.cards.length) return;
    answeredRef.current = new Set(snap.answered);
    setMixMatchCards(null); setMixMatchPhase(false);
    setSessionModes(snap.sessionModes);
    setMode(snap.mode);
    setSession(snap.cards);
    setIndex(Math.min(snap.index, snap.cards.length - 1));
    setCorrectCount(snap.correctCount);
    setWrongCards(snap.wrongCards);
    setDone(false);
  };

  const exit = () => {
    // Keep the session resumable but mark it paused, so coming back lands on
    // the home screen with a Continue banner rather than auto-reopening it.
    if (session && mode && !done && !mixMatchPhase) {
      const snap: SessionSnapshot = {
        mode, sessionModes, cards: session, index, correctCount, wrongCards,
        answered: [...answeredRef.current], exited: true,
      };
      try { window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(snap)); } catch { /* ignore */ }
      setResumable(snap);
    }
    setSession(null); setMode(null); setDone(false); setSessionModes(null);
    setMixMatchCards(null); setMixMatchPhase(false);
  };

  const resume = () => { if (resumable) applySnapshot(resumable); };
  const discardResumable = () => { clearSnapshot(); setResumable(null); };

  const setUpTo = (value: number | null) => setState((s) => ({ ...s, studiedUpTo: value }));

  // ---- Active session ----
  if (session && mode) {
    const total = session.length;
    if (done) {
      const pct = total ? Math.round((correctCount / total) * 100) : 0;
      return (
        <div className="practice-root focus">
          <div className="result-card">
            <div className={`result-ring ${pct >= 80 ? "great" : pct >= 50 ? "ok" : "low"}`}>
              <Trophy size={30} /><strong>{pct}%</strong>
            </div>
            <h2>{pct >= 80 ? t("practice.resultStrong") : pct >= 50 ? t("practice.resultSolid") : t("practice.resultRetry")}</h2>
            <p>
              {t("practice.resultSummary", { correct: correctCount, total })}
              {wrongCards.length ? t("practice.resultReviewSuffix", { count: wrongCards.length }) : ""}
              {t("practice.sentenceEnd")}
            </p>
            <div className="result-actions">
              {wrongCards.length > 0 && (
                <button className="btn btn-primary" onClick={() => startSession(mode, wrongCards)}>
                  <RotateCcw size={17} /> {t("practice.reviewMissed", { count: wrongCards.length })}
                </button>
              )}
              <button className="btn btn-ghost" onClick={() => (sessionModes ? startMix() : startSession(mode))}>{t("practice.newSet")} <ArrowRight size={16} /></button>
              <button className="text-button" onClick={exit}><ChevronLeft size={15} /> {t("practice.backToPractice")}</button>
            </div>
          </div>
          <ToastHost toasts={toasts} />
        </div>
      );
    }

    if (mixMatchPhase && mixMatchCards) {
      return (
        <div className="practice-root focus">
          <div className="session-bar">
            <button className="back-button" onClick={exit}><X size={17} /> {t("practice.exit")}</button>
            <span className="session-title">{t("practice.bonusRound")}</span>
          </div>
          <MatchGame
            cards={mixMatchCards}
            onResult={(id, correct) => setState((s) => recordResult(s, id, correct))}
            onDone={() => { setMixMatchPhase(false); setDone(true); }}
          />
          <ToastHost toasts={toasts} />
        </div>
      );
    }

    const activeMode: Mode = sessionModes ? sessionModes[index] : mode;
    const sessionTitle = sessionModes ? t("practice.mixedPractice") : modeLabel(t, mode);
    return (
      <div className="practice-root focus">
        <div className="session-bar">
          <button className="back-button" onClick={exit}><X size={17} /> {t("practice.exit")}</button>
          <span className="session-title">{sessionTitle}</span>
          {activeMode !== "match" && (
            <div className="session-bar-end">
              <button className="session-prev" onClick={prev} disabled={index === 0} aria-label={t("practice.previousCard")}>
                <ChevronLeft size={15} /> {t("practice.back")}
              </button>
              <button
                className={`mark-btn ${state.marked.includes(session[index].id) ? "on" : ""}`}
                onClick={() => setState((s) => toggleMarked(s, session[index].id))}
                aria-pressed={state.marked.includes(session[index].id)}
                title={t("practice.markTrickyTitle")}
              >
                <Star size={15} /> {state.marked.includes(session[index].id) ? t("practice.tricky") : t("practice.mark")}
              </button>
              <span className="session-count">{index + 1} / {total}</span>
            </div>
          )}
        </div>
        {activeMode !== "match" && (
          <div className="session-progress"><div style={{ width: `${(index / total) * 100}%` }} /></div>
        )}
        {activeMode === "match" ? (
          <MatchGame cards={session} onResult={handleResult} onDone={() => setDone(true)} />
        ) : (
          <CardExercise
            key={session[index].id}
            card={session[index]}
            mode={activeMode}
            pool={allUnlocked}
            onResult={(correct) => handleResult(session[index].id, correct)}
            onNext={next}
            isLast={index + 1 === total}
          />
        )}
        <ToastHost toasts={toasts} />
      </div>
    );
  }

  // ---- Empty (only if the learner pins the slider to 0) ----
  if (allUnlocked.length === 0) {
    return (
      <div className="practice-root">
        <div className="practice-empty">
          <Lock size={28} />
          <h3>{t("practice.emptyTitle")}</h3>
          <p>{t("practice.emptyBody")}</p>
          <LessonControl upTo={0} all={false} words={0} onSet={setUpTo} />
        </div>
      </div>
    );
  }

  return (
    <div className="practice-root">
      {resumable && (
        <div className="resume-banner">
          <button className="resume-main" onClick={resume}>
            <RotateCcw size={18} />
            <span className="resume-text">
              <strong>{t("practice.resumeTitle")}</strong>
              <small>{t("practice.resumeMeta", {
                mode: resumable.sessionModes ? t("practice.mixedPractice") : modeLabel(t, resumable.mode),
                index: Math.min(resumable.index, resumable.cards.length - 1) + 1,
                total: resumable.cards.length,
              })}</small>
            </span>
            <ArrowRight size={18} />
          </button>
          <button className="resume-x" aria-label={t("practice.discardSession")} onClick={discardResumable}><X size={16} /></button>
        </div>
      )}
      <div className="practice-stats">
        <div className="pstat"><strong>{summary.total}</strong><span>{t("practice.wordsInRange")}</span></div>
        <div className="pstat known"><strong>{summary.knownCount}</strong><span>{t("practice.known")}</span></div>
        <div className="pstat learning"><strong>{summary.learningCount}</strong><span>{t("practice.learning")}</span></div>
        <div className="pstat new"><strong>{summary.newCount}</strong><span>{t("practice.new")}</span></div>
      </div>
      <div className="mastery-bar" aria-hidden="true">
        <div className="seg known" style={{ width: `${summary.total ? (summary.knownCount / summary.total) * 100 : 0}%` }} />
        <div className="seg learning" style={{ width: `${summary.total ? (summary.learningCount / summary.total) * 100 : 0}%` }} />
      </div>

      <div className="practice-meta">
        <span className="pmeta"><Zap size={15} /> {formatNumber(state.xp)} XP</span>
        <span className="pmeta"><Flame size={15} /> {t(streakDays === 1 ? "practice.daysOne" : "practice.daysOther", { count: streakDays })}</span>
        <button className="review-btn" disabled={dueCount === 0} onClick={() => startSession("flashcards", undefined, true)}>
          <RotateCcw size={15} /> {dueCount > 0 ? t("practice.reviewDue", { count: dueCount }) : t("practice.allCaughtUp")}
        </button>
        <button className="review-btn tricky" disabled={trickyCards.length === 0} onClick={startTricky}>
          <Star size={15} /> {trickyCards.length > 0 ? t("practice.trickyCount", { count: trickyCards.length }) : t("practice.noTrickyWords")}
        </button>
        <button className="review-btn mistakes" disabled={mistakeCards.length === 0} onClick={startMistakes}>
          <Target size={15} /> {mistakeCards.length > 0 ? t("practice.mistakesCount", { count: mistakeCards.length }) : t("practice.noMistakes")}
        </button>
      </div>

      <LessonControl upTo={upTo} all={all} words={allUnlocked.length} onSet={setUpTo} />

      <div className="practice-scope">
        {lessonFilter ? (
          <>
            <span className="scope-label">{t("practice.practising")}</span>
            <span className="focus-chip">
              {t("practice.focusChip", { level: lessonFilter.level, lesson: lessonFilter.lesson })}
              {focusTitle ? ` · ${focusTitle}` : ""}
              <button onClick={() => setLessonFilter(null)} aria-label={t("practice.clearLessonFocus")}>✕</button>
            </span>
          </>
        ) : (
          <>
            <span className="scope-label">{t("practice.practiceFrom")}</span>
            <div className="scope-chips">
              <button className={scope === "all" ? "active" : ""} onClick={() => setScope("all")}>{t("practice.allInRange")}</button>
              {unlockedLevels.map((lvl) => (
                <button key={lvl} className={scope === lvl ? "active" : ""} onClick={() => setScope(lvl)}>{lvl}</button>
              ))}
            </div>
          </>
        )}
        <label className="weak-toggle">
          <input type="checkbox" checked={weakOnly} onChange={(e) => setWeakOnly(e.target.checked)} /> {t("practice.focusWeak")}
        </label>
      </div>

      <div className="mode-grid">
        {MODES.map((m) => {
          const Icon = m.icon;
          const available = modeAvailable(m.id);
          return (
            <button key={m.id} className={`mode-card ${available ? "" : "disabled"}`} disabled={!available} onClick={() => startSession(m.id)}>
              <span className="mode-icon"><Icon size={22} /></span>
              <div><h3>{modeLabel(t, m.id)}{m.beta && <span className="mode-beta">{t("practice.beta")}</span>}</h3><p>{modeBlurb(t, m.id)}</p></div>
              {available ? <ArrowRight size={18} /> : <Lock size={16} />}
            </button>
          );
        })}
      </div>

      <button className="mix-toggle" onClick={() => setMixOpen((o) => !o)} aria-expanded={mixOpen}>
        <Shuffle size={16} /> {mixOpen ? t("practice.hideMix") : t("practice.buildMix")}
      </button>
      {mixOpen && (
        <div className="mix-builder">
          <div className="mix-section">
            <div className="mix-section-head">
              <span className="scope-label">{t("practice.includeExercises")}</span>
              <div className="mix-quick">
                <button type="button" onClick={() => setMixSelected(new Set(MIXABLE))}>{t("practice.selectAll")}</button>
                <button type="button" onClick={() => setMixSelected(new Set())}>{t("practice.clear")}</button>
              </div>
            </div>
            <div className="mix-chips">
              {MIXABLE.map((m) => (
                <button key={m} className={`mix-chip ${mixSelected.has(m) ? "on" : ""}`} onClick={() => toggleMix(m)}>{modeLabel(t, m)}</button>
              ))}
            </div>
          </div>
          <div className="mix-section">
            <span className="scope-label">{t("practice.questions")}</span>
            <div className="scope-chips">
              {mixPresets.map((n) => <button key={n} className={mixCount === n ? "active" : ""} onClick={() => setMixCount(n)}>{n}</button>)}
              <button className={mixCount >= maxMix ? "active" : ""} onClick={() => setMixCount(maxMix)}>{t("practice.allAvailable", { count: maxMix })}</button>
            </div>
            <div className="mix-stepper">
              <button type="button" className="mix-step" aria-label={t("practice.fewerQuestions")} disabled={mixCount <= 1} onClick={() => setMixCount((c) => Math.max(1, c - 1))}><Minus size={15} /></button>
              <input
                type="number" min={1} max={maxMix} value={mixCount} aria-label={t("practice.questionCountLabel")}
                onChange={(e) => { const v = parseInt(e.target.value, 10); setMixCount(Number.isNaN(v) ? 1 : Math.min(maxMix, Math.max(1, v))); }}
              />
              <button type="button" className="mix-step" aria-label={t("practice.moreQuestions")} disabled={mixCount >= maxMix} onClick={() => setMixCount((c) => Math.min(maxMix, c + 1))}><Plus size={15} /></button>
              <span className="mix-stepper-note">{t("practice.ofAvailable", { max: maxMix })}</span>
            </div>
          </div>
          <p className="mix-note">{t("practice.mixNote")}</p>
          <button className="btn btn-primary mix-start" disabled={mixSelected.size === 0 || scopedPool.length === 0} onClick={startMix}>
            <Shuffle size={16} /> {t("practice.startMix")}
          </button>
        </div>
      )}

      <div className="badge-row">
        {BADGES.map((b) => {
          const earned = state.badges.includes(b.id);
          const copy = badgeCopy(t, b);
          return <span key={b.id} className={`badge ${earned ? "earned" : ""}`} title={copy.hint}><Award size={14} /> {copy.name}</span>;
        })}
      </div>

      <div className="practice-note">
        <Sparkles size={16} />
        <p>{t("practice.tipBefore")}<b>{t("practice.tipReviewDue")}</b>{t("practice.tipMiddle")}<b>{t("practice.tipFillGap")}</b>{t("practice.tipAnd")}<b>{t("practice.tipDictation")}</b>{t("practice.tipAfter")}</p>
      </div>

      <ToastHost toasts={toasts} />
    </div>
  );
}

function ToastHost({ toasts }: { toasts: { id: number; text: string }[] }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-wrap" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast"><Sparkles size={15} /> {t.text}</div>
      ))}
    </div>
  );
}

function LessonControl({ upTo, all, words, onSet }: { upTo: number; all: boolean; words: number; onSet: (v: number | null) => void }) {
  const { t } = useI18n();
  const at = deckAtIndex(upTo);
  const label = all
    ? t("practice.wholeCourse")
    : at
      ? `${at.level} ${t("common.lessonLong", { lesson: at.lesson })}`
      : t("practice.theStart");
  return (
    <div className="lesson-control">
      <div className="lesson-control-head">
        <Target size={16} />
        <span>
          {t("practice.studiedUpTo")}
          <strong>{label}</strong>
          {t(words === 1 ? "practice.studiedWordsOne" : "practice.studiedWordsOther", { count: words })}
        </span>
        {all ? <em className="auto-tag">{t("practice.wholeCourseTag")}</em> : <button className="text-button" onClick={() => onSet(null)}><RotateCcw size={13} /> {t("practice.practiseAll")}</button>}
      </div>
      <input
        type="range"
        min={0}
        max={totalDecks}
        value={upTo}
        onChange={(e) => onSet(Number(e.target.value))}
        aria-label={t("practice.sliderLabel")}
      />
      <div className="lesson-control-scale"><span>{t("practice.sliderStart")}</span><span>{t("practice.sliderEnd")}</span></div>
    </div>
  );
}
