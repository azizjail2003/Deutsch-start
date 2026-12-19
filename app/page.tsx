"use client";

import {
  ArrowRight, ArrowUpRight, Award, BookOpen, Check, ChevronLeft, ChevronRight, Clock, Download, Dumbbell,
  Flame, GraduationCap, HardDriveDownload, Headphones, Languages, Library, Lock, Maximize, Minimize, MapPin, Mic, Moon, Palette,
  PenLine, Play, RotateCcw, Search, Settings, Sparkles, Star, Sun, Target, Trash2, Trophy, Type, Upload,
  Volume2, X, Zap,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  GermanLevel, lessons, lessonUrl, SkillId, totalLessons, vocabularyUrl,
} from "@/data/german";
import {
  allCards, BADGES, effectiveIndex, getPracticeXp, getVolume, initialPracticeState, loadPracticeState, masteryOf,
  playEffect, practiceStreak, PracticeState, savePracticeState, setSoundEnabled, setVolume, soundEnabled,
  speakGerman, summarize, toggleMarked,
} from "@/lib/practice";
import {
  deckAtIndex, initialPlanState, lessonIndicesForDay, loadPlanState, markDay, PlanState,
  planStatus, planUnlockedIndex, planXp, resetAnchorToToday, savePlanState, startTrack,
  TRACKS, trackById, unmarkDay, XP_PER_DAY,
} from "@/lib/plan";
import Practice from "@/components/Practice";
import SoundControl from "@/components/SoundControl";
import ConfirmDialog from "@/components/ConfirmDialog";
import WhatsNew, { WhatsNewItem } from "@/components/WhatsNew";
import Logo from "@/components/Logo";
import { clearAllData, exportBackup, importBackup, readableAccent } from "@/lib/settings";
import { useI18n } from "@/lib/i18n/context";
import type { TranslateVars, UiKey } from "@/lib/i18n";
import { LOCALE_LABELS, LOCALES } from "@/lib/i18n/types";
import { badgeCopy, trackCopy } from "@/lib/i18n/content";
import {
  cardMeaning, getCardTranslation, getLocalizedLessons, getLocalizedLevels,
  getLocalizedResources, getLocalizedSkills, localizedLessonTitle,
} from "@/data/translations";

type TFunction = (key: UiKey, vars?: TranslateVars) => string;

// Bump this tag whenever there's a new batch of features to announce. Returning
// learners (anyone with saved progress) see the note once; then it's dismissed.
const WHATS_NEW_VERSION = "2026-07-practice";
const WHATS_NEW_KEY = "deutsch-start-whatsnew";

function whatsNewItems(t: TFunction): WhatsNewItem[] {
  return [
    { icon: Target, title: t("whatsNew.items.mistakesTitle"), body: t("whatsNew.items.mistakesBody") },
    { icon: Check, title: t("whatsNew.items.choiceTitle"), body: t("whatsNew.items.choiceBody") },
    { icon: RotateCcw, title: t("whatsNew.items.reviewsTitle"), body: t("whatsNew.items.reviewsBody") },
    { icon: Award, title: t("whatsNew.items.progressTitle"), body: t("whatsNew.items.progressBody") },
  ];
}

const skillIcon: Record<SkillId, React.ComponentType<{ size?: number }>> = {
  grammar: BookOpen, vocabulary: Library, listening: Headphones,
  speaking: Mic, writing: PenLine, exam: GraduationCap,
};

function Countdown() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  const ms = Math.max(0, midnight.getTime() - now);
  const pad = (n: number) => String(n).padStart(2, "0");
  return <strong className="countdown">{pad(Math.floor(ms / 3600000))}:{pad(Math.floor((ms % 3600000) / 60000))}:{pad(Math.floor((ms % 60000) / 1000))}</strong>;
}

type View = "home" | "plan" | "lessons" | "dictionary" | "practice" | "progress" | "resources" | "settings";
const NAV: [View, UiKey][] = [
  ["home", "nav.home"], ["plan", "nav.plan"], ["lessons", "nav.lessons"], ["dictionary", "nav.dictionary"],
  ["practice", "nav.practice"], ["progress", "nav.progress"], ["resources", "nav.resources"], ["settings", "nav.settings"],
];

const ACCENTS: { labelKey: UiKey; value: string }[] = [
  { labelKey: "settings.accentGold", value: "" }, // default brand gold
  { labelKey: "settings.accentAmber", value: "#d98a23" },
  { labelKey: "settings.accentCrimson", value: "#c23b2e" },
  { labelKey: "settings.accentForest", value: "#2f8f5b" },
  { labelKey: "settings.accentTeal", value: "#2f8f86" },
  { labelKey: "settings.accentIndigo", value: "#5b6cc4" },
  { labelKey: "settings.accentRose", value: "#d1567f" },
];
const SCALES: { labelKey: UiKey; value: number }[] = [
  { labelKey: "settings.sizeCompact", value: 0.9 }, { labelKey: "settings.sizeDefault", value: 1 },
  { labelKey: "settings.sizeLarge", value: 1.1 }, { labelKey: "settings.sizeXL", value: 1.25 },
];

export default function Home() {
  const { t, locale, setLocale, formatNumber } = useI18n();
  const localizedLessons = useMemo(() => getLocalizedLessons(locale), [locale]);
  const localizedLevels = useMemo(() => getLocalizedLevels(locale), [locale]);
  const localizedSkills = useMemo(() => getLocalizedSkills(locale), [locale]);
  const localizedResources = useMemo(() => getLocalizedResources(locale), [locale]);
  const localizedNews = useMemo(() => whatsNewItems(t), [t]);
  const rawLessonById = useMemo(() => new Map(lessons.map((l) => [l.id, l])), []);
  const [view, setView] = useState<View>("home");
  const [dark, setDark] = useState(false);
  const [accent, setAccent] = useState<string>("");
  const [uiScale, setUiScale] = useState<number>(1);
  const [practice, setPractice] = useState<PracticeState>(initialPracticeState);
  const [reviewSignal, setReviewSignal] = useState(0);
  const [query, setQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState<GermanLevel | "all">("all");
  const [dictQuery, setDictQuery] = useState("");
  const [dictLevel, setDictLevel] = useState<GermanLevel | "all">("all");
  const [dictMarkedOnly, setDictMarkedOnly] = useState(false);
  const [focus, setFocus] = useState<{ level: GermanLevel; lesson: number } | null>(null);
  const [sound, setSound] = useState(true);
  const [volume, setVolumeState] = useState(0.7);
  const [plan, setPlan] = useState<PlanState>(initialPlanState);
  const [hydrated, setHydrated] = useState(false);
  const [planToast, setPlanToast] = useState<{ day: number; xp: number } | null>(null);
  const [viewedDay, setViewedDay] = useState<number | null>(null);
  const [showNext, setShowNext] = useState(false);
  const [, setTick] = useState(0);
  const [confirm, setConfirm] = useState<{ title: string; message: string; confirmLabel: string; danger: boolean; onConfirm: () => void } | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [hasNews, setHasNews] = useState(false);

  useEffect(() => {
    setDark(localStorage.getItem("deutsch-start-theme") === "dark");
    setAccent(localStorage.getItem("deutsch-start-accent") ?? "");
    const sc = parseFloat(localStorage.getItem("deutsch-start-scale") ?? "1");
    setUiScale(Number.isFinite(sc) ? sc : 1);
    setSound(soundEnabled());
    setVolumeState(getVolume());
    setPlan(loadPlanState());
    setPractice(loadPracticeState());
    setHydrated(true);
    // Show the "what's new" note once to returning learners (anyone with saved
    // progress). First-time visitors have nothing to catch up on, so we just mark
    // it seen without interrupting them.
    try {
      if (localStorage.getItem(WHATS_NEW_KEY) !== WHATS_NEW_VERSION) {
        const returning = !!(localStorage.getItem("deutsch-start-practice-v1") || localStorage.getItem("deutsch-start-plan-v1"));
        if (returning) { setWhatsNewOpen(true); setHasNews(true); }
        else localStorage.setItem(WHATS_NEW_KEY, WHATS_NEW_VERSION);
      }
    } catch { /* localStorage unavailable — skip the note */ }
  }, []);

  const dismissWhatsNew = () => {
    try { localStorage.setItem(WHATS_NEW_KEY, WHATS_NEW_VERSION); } catch { /* ignore */ }
    setHasNews(false);
    setWhatsNewOpen(false);
  };
  useEffect(() => { if (hydrated) savePlanState(plan); }, [plan, hydrated]);
  // Keep plan status fresh across midnight, and roll the anchor (resetting the
  // streak) if a due day was missed.
  useEffect(() => {
    if (!hydrated || !plan.trackId) return;
    const check = () => {
      const t = trackById(plan.trackId);
      if (t && planStatus(plan, t).behind) setPlan((p) => resetAnchorToToday(p));
      setTick((x) => x + 1);
    };
    check();
    const id = window.setInterval(check, 30000);
    return () => window.clearInterval(id);
  }, [hydrated, plan]);

  const track = trackById(plan.trackId);
  const planIndex = track ? planUnlockedIndex(plan, track) : undefined;
  const totalXp = planXp(plan) + (hydrated ? getPracticeXp() : 0);

  const progressData = useMemo(() => {
    const stats = practice.stats;
    let seen = 0, correct = 0;
    for (const id of Object.keys(stats)) { seen += stats[id].seen; correct += stats[id].correct; }
    const accuracy = seen ? Math.round((correct / seen) * 100) : 0;
    const overall = summarize(allCards, stats);
    const byLevel = (["A1", "A2", "B1"] as const).map((lvl) => ({ lvl, ...summarize(allCards.filter((c) => c.level === lvl), stats) }));
    const weak = allCards
      .filter((c) => { const s = stats[c.id]; return s && s.seen > 0 && (s.lastWrong || s.correct / s.seen < 0.6); })
      .sort((a, b) => { const sa = stats[a.id], sb = stats[b.id]; return (sa.correct / sa.seen) - (sb.correct / sb.seen); })
      .slice(0, 12);
    const daySet = new Set(practice.days);
    const cells: { date: string; active: boolean }[] = [];
    const today = new Date();
    for (let i = 90; i >= 0; i--) {
      const d = new Date(today); d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      cells.push({ date: iso, active: daySet.has(iso) });
    }
    return { accuracy, seen, overall, byLevel, weak, cells, streak: practiceStreak(practice.days), daysActive: practice.days.length };
  }, [practice]);

  const choosePlan = (id: string) => { const t = trackById(id); if (t) setPlan(startTrack(t)); };
  const resetPlan = () => setConfirm({
    title: t("plan.confirmChangeTitle"),
    message: t("plan.confirmChangeMessage"),
    confirmLabel: t("plan.confirmChangeLabel"),
    danger: true,
    onConfirm: () => { setPlan(initialPlanState()); setViewedDay(null); setShowNext(false); setConfirm(null); },
  });
  const completePlanDay = (d: number) => {
    setPlan((p) => markDay(p, d));
    setShowNext(false);
    playEffect("achievement");
    setPlanToast({ day: d, xp: XP_PER_DAY });
    window.setTimeout(() => setPlanToast((t) => (t && t.day === d ? null : t)), 8000);
  };
  const undoPlanDay = () => { if (planToast) { setPlan((p) => unmarkDay(p, planToast.day)); setPlanToast(null); } };
  useEffect(() => { document.documentElement.dataset.theme = dark ? "dark" : "light"; }, [dark]);
  useEffect(() => {
    const doc = document as Document & { webkitFullscreenElement?: Element };
    const sync = () => setFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    sync();
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    if (accent) {
      const safe = readableAccent(accent);
      root.style.setProperty("--gold", safe);
      root.style.setProperty("--gold-soft", safe);
      root.style.setProperty("--ring", safe);
    } else {
      root.style.removeProperty("--gold");
      root.style.removeProperty("--gold-soft");
      root.style.removeProperty("--ring");
    }
  }, [accent]);
  useEffect(() => { document.documentElement.style.zoom = String(uiScale); }, [uiScale]);
  const toggleTheme = () => setDark((v) => { const n = !v; localStorage.setItem("deutsch-start-theme", n ? "dark" : "light"); return n; });
  const toggleFullscreen = () => {
    const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void };
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (doc.fullscreenElement || doc.webkitFullscreenElement) (doc.exitFullscreen || doc.webkitExitFullscreen)?.call(doc);
    else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el);
  };
  const changeAccent = (v: string) => { setAccent(v); localStorage.setItem("deutsch-start-accent", v); };
  const changeScale = (v: number) => { setUiScale(v); localStorage.setItem("deutsch-start-scale", String(v)); };
  const resetAppearance = () => { changeAccent(""); changeScale(1); };

  const restoreRef = useRef<HTMLInputElement>(null);
  const [dataMsg, setDataMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const downloadBackup = () => {
    const blob = new Blob([exportBackup()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url; a.download = `deutsch-start-backup-${stamp}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    setDataMsg({ ok: true, text: t("settings.backupDownloaded") });
  };
  const onRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importBackup(String(reader.result));
      if (!res.ok) {
        const errorKey: UiKey =
          res.error === "invalid-json" ? "settings.importInvalidJson"
          : res.error === "invalid-backup" ? "settings.importInvalidBackup"
          : res.error === "no-data" ? "settings.importNoData"
          : "settings.restoreFailed";
        setDataMsg({ ok: false, text: t(errorKey) });
        return;
      }
      setConfirm({
        title: t("settings.backupLoadedTitle"),
        message: t("settings.backupLoadedMessage"),
        confirmLabel: t("settings.reloadNow"),
        danger: false,
        onConfirm: () => window.location.reload(),
      });
    };
    reader.readAsText(file);
  };
  const clearData = () => setConfirm({
    title: t("settings.eraseTitle"),
    message: t("settings.eraseMessage"),
    confirmLabel: t("settings.eraseConfirm"),
    danger: true,
    onConfirm: () => { clearAllData(); window.location.reload(); },
  });
  const toggleSound = () => setSound((s) => { const n = !s; setSoundEnabled(n); return n; });
  const changeVolume = (v: number) => {
    setVolumeState(v); setVolume(v);
    if (v > 0 && !sound) { setSound(true); setSoundEnabled(true); }
  };

  const go = (v: View) => {
    if (v === "progress" || v === "dictionary") setPractice(loadPracticeState());
    setView(v);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const reviewWeak = () => { setReviewSignal((n) => n + 1); go("practice"); };
  const toggleMark = (id: string) => setPractice((p) => { const n = toggleMarked(p, id); savePracticeState(n); return n; });
  const openLevel = (lvl: GermanLevel) => { setLevelFilter(lvl); go("lessons"); };
  const practiceLesson = (l: { level: GermanLevel; number: number }) => { setFocus({ level: l.level, lesson: l.number }); go("practice"); };

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return localizedLessons.filter((l) => {
      if (levelFilter !== "all" && l.level !== levelFilter) return false;
      if (!term) return true;
      const raw = rawLessonById.get(l.id);
      return (
        l.title.toLowerCase().includes(term) ||
        l.grammar.toLowerCase().includes(term) ||
        l.vocabulary.toLowerCase().includes(term) ||
        (raw ? raw.title.toLowerCase().includes(term) || raw.grammar.toLowerCase().includes(term) || raw.vocabulary.toLowerCase().includes(term) : false) ||
        `${l.level.toLowerCase()}${l.number}` === term.replace(/\s+/g, "") ||
        String(l.number) === term
      );
    });
  }, [query, levelFilter, localizedLessons, rawLessonById]);

  // Dictionary: every word, with lessons not yet reached shown locked.
  const reachedIndex = planIndex ?? effectiveIndex(practice);
  const markedSet = useMemo(() => new Set(practice.marked), [practice.marked]);
  const dict = useMemo(() => {
    const term = dictQuery.trim().toLowerCase();
    const rows = allCards.filter((c) => {
      if (dictMarkedOnly && !markedSet.has(c.id)) return false;
      if (dictLevel !== "all" && c.level !== dictLevel) return false;
      if (!term) return true;
      return (
        c.de.toLowerCase().includes(term) ||
        c.en.toLowerCase().includes(term) ||
        cardMeaning(locale, c).toLowerCase().includes(term)
      );
    });
    const unlocked = allCards.filter((c) => c.deckIndex <= reachedIndex).length;
    const counts = (["A1", "A2", "B1"] as const).map((id) => ({ id, count: allCards.filter((c) => c.level === id).length }));
    return { rows, unlocked, counts };
  }, [dictQuery, dictLevel, dictMarkedOnly, markedSet, reachedIndex, locale]);

  const start = localizedLessons[0];

  return (
    <div className="app">
      <header className="site-header">
        <div className="wrap">
          <button className="brand" onClick={() => go("home")}>
            <span className="brand-mark"><Logo /></span>
            <span>Deutsch <b>Start</b></span>
          </button>
          <nav>
            {NAV.map(([v, labelKey]) => (
              <button key={v} className={view === v ? "active" : ""} onClick={() => go(v)}>{t(labelKey)}</button>
            ))}
          </nav>
          <div className="header-actions">
            <span className="free-pill"><Sparkles size={13} /> {t("header.free")}</span>
            <button
              className="lang-switch"
              onClick={() => setLocale(locale === "en" ? "zh-CN" : "en")}
              aria-label={t("language.switchLabel")}
              title={`${t("language.label")}: ${LOCALE_LABELS[locale]}`}
            >
              <Languages size={15} />
              <span>{locale === "en" ? t("language.shortChinese") : t("language.shortEnglish")}</span>
            </button>
            <button className={`icon-button whatsnew-btn ${hasNews ? "has-news" : ""}`} aria-label={t("header.whatsNew")} onClick={() => setWhatsNewOpen(true)}>
              <Sparkles size={18} />
            </button>
            <SoundControl sound={sound} volume={volume} onToggle={toggleSound} onVolume={changeVolume} />
            <button className="icon-button" aria-label={fullscreen ? t("header.exitFullscreen") : t("header.enterFullscreen")} onClick={toggleFullscreen}>
              {fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
            </button>
            <button className="icon-button" aria-label={t("header.toggleTheme")} onClick={toggleTheme}>
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>

      {view === "home" && (
        <main className="wrap">
          {track && (() => {
            const st = planStatus(plan, track);
            const copy = trackCopy(t, track.id);
            return (
              <button className="plan-resume" onClick={() => go("plan")}>
                <span className="plan-resume-ic"><Target size={18} /></span>
                <span className="plan-resume-text">
                  <strong>
                    {st.finished
                      ? t("home.planResumeComplete")
                      : st.due
                        ? t("home.planResumeDue", { day: st.currentDay })
                        : t("home.planResumeNext", { day: st.currentDay })}
                  </strong>
                  <small>
                    {t("home.planResumeMeta", { track: copy.name, xp: formatNumber(totalXp), streak: st.streak })}
                    {st.daysAhead > 0 ? t("home.planResumeAhead", { days: st.daysAhead }) : ""}
                  </small>
                </span>
                <ArrowRight size={18} />
              </button>
            );
          })()}
          <section className="hero">
            <div>
              <span className="eyebrow"><MapPin size={13} /> {t("home.eyebrow")}</span>
              <h1>{t("home.heroLine1")}<br />{t("home.heroLine2Before")}<em>{t("home.heroEmphasis")}</em>{t("home.heroLine2After")}</h1>
              <p>
                {t("home.heroP1")}<b>{t("home.heroP1Bold")}</b>{t("home.heroP2", { lessons: totalLessons })}
              </p>
              <div className="hero-cta">
                <button className="btn btn-primary" onClick={() => go("lessons")}>{t("home.exploreLessons")} <ArrowRight size={18} /></button>
                <button className="btn btn-ghost" onClick={() => go("practice")}>{t("home.practiceVocabulary")}</button>
              </div>
              <div className="hero-stats">
                <div><strong>{totalLessons}</strong><span>{t("home.statLessons")}</span></div>
                <div><strong>3</strong><span>{t("home.statLevels")}</span></div>
                <div><strong>~900</strong><span>{t("home.statCards")}</span></div>
              </div>
            </div>
            <aside className="hero-card">
              <span className="eyebrow">{t("home.beginHere")}</span>
              <h3>{t("home.startLessonEyebrow")} {start.title}</h3>
              <p>{t("home.startLessonBody")}</p>
              <a className="btn btn-primary" href={lessonUrl(start)} target="_blank" rel="noreferrer">
                <Play size={16} fill="currentColor" /> {t("home.openLesson1")}
              </a>
              <div className="lesson-peek">
                {localizedLessons.slice(1, 4).map((l) => (
                  <a key={l.id} href={lessonUrl(l)} target="_blank" rel="noreferrer">
                    <span><b>{t("common.lessonShort", { lesson: l.number })}</b> · {l.title}</span>
                    <ArrowUpRight size={15} />
                  </a>
                ))}
              </div>
            </aside>
          </section>

          <button className="dict-cta" onClick={() => go("dictionary")}>
            <span className="dict-cta-ic"><Library size={18} /></span>
            <span className="plan-resume-text">
              <strong>{t(dict.unlocked === 1 ? "home.wordsUnlockedOne" : "home.wordsUnlockedOther", { count: dict.unlocked })}</strong>
              <small>{t("home.dictCtaBody")}</small>
            </span>
            <ArrowRight size={18} />
          </button>

          <section className="section">
            <div className="section-head">
              <span className="eyebrow"><MapPin size={13} /> {t("home.roadmapEyebrow")}</span>
              <h2>{t("home.roadmapTitle")}</h2>
              <p>{t("home.roadmapDesc")}</p>
            </div>
            <div className="unit-grid">
              {localizedLevels.map((lvl) => (
                <button className="unit-card" key={lvl.id} onClick={() => openLevel(lvl.id)}>
                  <div className="unit-range">
                    <span className="unit-num">{lvl.id} · {lvl.tag}</span>
                    <span className="unit-count">{t(lvl.count === 1 ? "home.levelLessonsOne" : "home.levelLessonsOther", { count: lvl.count })}</span>
                  </div>
                  <h3>{lvl.blurb}</h3>
                  <p>{lvl.focus}</p>
                  <span className="unit-go">{t("home.viewLevelLessons", { level: lvl.id })} <ArrowRight size={15} /></span>
                </button>
              ))}
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <span className="eyebrow"><Sparkles size={13} /> {t("home.howEyebrow")}</span>
              <h2>{t("home.howTitle")}</h2>
            </div>
            <div className="step-grid">
              <button className="step-card" onClick={() => go("lessons")}>
                <span className="step-no">01</span><h3>{t("home.step1Title")}</h3>
                <p>{t("home.step1Body")}</p>
                <span className="unit-go">{t("home.step1Link")} <ArrowRight size={14} /></span>
              </button>
              <button className="step-card" onClick={() => go("practice")}>
                <span className="step-no">02</span><h3>{t("home.step2Title")}</h3>
                <p>{t("home.step2Body")}</p>
                <span className="unit-go">{t("home.step2Link")} <ArrowRight size={14} /></span>
              </button>
              <button className="step-card" onClick={() => go("resources")}>
                <span className="step-no">03</span><h3>{t("home.step3Title")}</h3>
                <p>{t("home.step3Body")}</p>
                <span className="unit-go">{t("home.step3Link")} <ArrowRight size={14} /></span>
              </button>
            </div>
          </section>
        </main>
      )}

      {view === "plan" && (
        <main className="wrap">
          {!track ? (
            <>
              <div className="page-head">
                <span className="eyebrow"><Target size={13} /> {t("plan.eyebrow")}</span>
                <h1>{t("plan.title")}</h1>
                <p>{t("plan.desc")}</p>
              </div>
              <div className="unit-grid">
                {TRACKS.map((trackOption) => {
                  const copy = trackCopy(t, trackOption.id);
                  return (
                    <button className="unit-card" key={trackOption.id} onClick={() => choosePlan(trackOption.id)}>
                      <div className="unit-range">
                        <span className="unit-num">{t("plan.daysCount", { days: trackOption.days })}</span>
                        <span className="unit-count">{t("plan.lessonsCount", { count: trackOption.scope })}</span>
                      </div>
                      <h3>{copy.name}</h3>
                      <p>{copy.blurb}</p>
                      <p className="track-pace">{copy.pace}</p>
                      <span className="unit-go">{t("plan.startThisPlan")} <ArrowRight size={15} /></span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (() => {
            const st = planStatus(plan, track);
            const copy = trackCopy(t, track.id);
            const cur = st.currentDay;
            const pct = Math.round((st.completed / track.days) * 100);
            const vDay = Math.min(Math.max(viewedDay ?? Math.min(cur, track.days), 1), track.days);
            const vLessons = lessonIndicesForDay(track, vDay);
            const vCompleted = !!plan.completions[vDay];
            const viewingCurrent = vDay === cur && !st.finished;
            const showLessons = !viewingCurrent || st.finished || st.due || (st.covered && showNext);
            const vStatusKey: UiKey = vCompleted
              ? "plan.statusCompleted"
              : viewingCurrent
                ? (st.due ? "plan.statusDueToday" : "plan.statusToday")
                : vDay > cur ? "plan.statusUpcoming" : "plan.statusDay";
            return (
              <>
                <div className="page-head">
                  <span className="eyebrow"><Target size={13} /> {copy.name}</span>
                  <h1>
                    {st.finished
                      ? t("plan.completeTitle")
                      : st.due
                        ? t("plan.dueTitle", { day: cur })
                        : t("plan.todayTitle", { day: cur })}
                  </h1>
                  <p>
                    {st.finished
                      ? t("plan.completeDesc")
                      : st.due
                        ? t("plan.dueDesc")
                        : st.daysAhead > 0
                          ? t(st.daysAhead === 1 ? "plan.aheadDescOne" : "plan.aheadDescOther", { days: st.daysAhead })
                          : t("plan.todayDesc")}
                  </p>
                </div>
                <div className="plan-stats">
                  <div className="pstat"><span className="pstat-ic"><Zap size={16} /></span><div><strong>{formatNumber(totalXp)}</strong><span>{t("plan.xp")}</span></div></div>
                  <div className="pstat"><span className="pstat-ic"><Check size={16} /></span><div><strong>{st.completed}/{track.days}</strong><span>{t("plan.daysDone")}</span></div></div>
                  <div className="pstat"><span className="pstat-ic"><Flame size={16} /></span><div><strong>{st.streak}</strong><span>{t("plan.dayStreak")}</span></div></div>
                  <div className="pstat"><span className="pstat-ic"><Trophy size={16} /></span><div><strong>{pct}%</strong><span>{t("plan.complete")}</span></div></div>
                </div>
                <div className="mastery-bar" aria-hidden="true"><div className="seg known" style={{ width: `${pct}%` }} /></div>

                {st.finished ? (
                  <div className="today-card">
                    <div className="rest-msg"><Trophy size={16} /> {t("plan.everyDayComplete")}</div>
                    <div className="rest-actions"><button className="btn btn-ghost" onClick={() => go("practice")}><Dumbbell size={16} /> {t("plan.openPractice")}</button></div>
                  </div>
                ) : (
                  <div className="today-card">
                    <div className="day-nav">
                      <button className="day-nav-btn" disabled={vDay <= 1} onClick={() => setViewedDay(vDay - 1)} aria-label={t("plan.previousDay")}><ChevronLeft size={18} /></button>
                      <div className="day-nav-label">
                        <span className="eyebrow">{t("plan.dayOf", { status: t(vStatusKey), day: vDay, total: track.days })}</span>
                        <strong>
                          {vLessons.length
                            ? t(vLessons.length === 1 ? "plan.dayLessonsOne" : "plan.dayLessonsOther", { count: vLessons.length, time: copy.time })
                            : t("plan.lighterDay")}
                        </strong>
                      </div>
                      <button className="day-nav-btn" disabled={vDay >= track.days} onClick={() => setViewedDay(vDay + 1)} aria-label={t("plan.nextDay")}><ChevronRight size={18} /></button>
                    </div>

                    {showLessons && (
                      <div className="today-lessons">
                        {vLessons.map((idx) => {
                          const d = deckAtIndex(idx);
                          if (!d) return null;
                          const deckTitle = localizedLessonTitle(locale, d.level, d.lesson, d.title);
                          return (
                            <a key={idx} href={lessonUrl({ level: d.level, number: d.lesson })} target="_blank" rel="noreferrer">
                              <span className={`lesson-level ${d.level.toLowerCase()}`}>{d.level}</span>
                              <span className="today-title">{t("common.lessonLong", { lesson: d.lesson })} · {deckTitle}</span>
                              <ArrowUpRight size={15} />
                            </a>
                          );
                        })}
                      </div>
                    )}

                    {viewingCurrent ? (
                      st.due ? (
                        <>
                          <div className="today-actions">
                            <button className="btn btn-ghost" onClick={() => go("practice")}><Dumbbell size={16} /> {t("plan.practiceTodayWords")}</button>
                            <button className="btn btn-primary" onClick={() => completePlanDay(cur)}><Check size={16} /> {t("plan.markDayComplete")}</button>
                          </div>
                          <div className="due-line"><Clock size={16} /> {t("plan.dueInBefore")}<Countdown />{t("plan.dueInAfter")}</div>
                        </>
                      ) : (
                        <div className="rest-block">
                          <div className="rest-msg">
                            <Check size={16} /> {t("plan.allSetToday")}
                            {st.daysAhead > 0 ? t(st.daysAhead === 1 ? "plan.aheadSuffixOne" : "plan.aheadSuffixOther", { days: st.daysAhead }) : ""}
                            {t("practice.sentenceEnd")}
                          </div>
                          <div className="due-line"><Clock size={16} /> {t("plan.comeBackInBefore")}<Countdown /></div>
                          <div className="rest-actions">
                            <button className="text-button" onClick={() => setShowNext((s) => !s)}>{showNext ? t("plan.hideNextTask") : t("plan.showNextTask")}</button>
                            {showNext && <button className="btn btn-primary" onClick={() => completePlanDay(cur)}><Check size={16} /> {t("plan.startDayNow", { day: cur })}</button>}
                          </div>
                        </div>
                      )
                    ) : (
                      <div className="day-status">
                        {vCompleted
                          ? <><Check size={15} /> {t("plan.completed")}</>
                          : vDay > cur ? t("plan.upcomingFinishFirst") : t("plan.notCompletedYet")}
                      </div>
                    )}

                    {viewedDay != null && viewedDay !== cur && (
                      <button className="text-button day-back" onClick={() => setViewedDay(null)}>{t("plan.backToToday")}</button>
                    )}
                  </div>
                )}

                <button className="text-button plan-change" onClick={resetPlan}><RotateCcw size={14} /> {t("plan.changePlan")}</button>
              </>
            );
          })()}
        </main>
      )}

      {view === "lessons" && (
        <main className="wrap">
          <div className="page-head">
            <span className="eyebrow"><GraduationCap size={13} /> {t("lessons.eyebrow", { count: totalLessons })}</span>
            <h1>{t("lessons.title")}</h1>
            <p>{t("lessons.desc")}</p>
          </div>
          <div className="toolbar">
            <div className="search">
              <Search size={17} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("lessons.searchPlaceholder")} aria-label={t("lessons.searchLabel")} />
            </div>
            <button className="btn btn-ghost" onClick={() => go("dictionary")}><Library size={16} /> {t("lessons.yourDictionary")}</button>
          </div>
          <div className="unit-filter">
            <button className={levelFilter === "all" ? "active" : ""} onClick={() => setLevelFilter("all")}>{t("common.all")}</button>
            {localizedLevels.map((l) => (
              <button key={l.id} className={levelFilter === l.id ? "active" : ""} onClick={() => setLevelFilter(l.id)}>
                {l.id} <span className="filter-count">{l.count}</span>
              </button>
            ))}
          </div>
          <p className="lesson-count">{t(filtered.length === 1 ? "lessons.lessonsShownOne" : "lessons.lessonsShownOther", { count: filtered.length })}</p>
          {filtered.length === 0 ? (
            <div className="empty">{t("lessons.empty", { query })}</div>
          ) : (
            <div className="lesson-grid">
              {filtered.map((lesson) => {
                const lessonHref = lessonUrl(lesson);
                const vocabHref = vocabularyUrl(lesson);
                const hasVocabPage = vocabHref !== lessonHref;
                return (
                  <article className="lesson-card" key={lesson.id}>
                    <span className="lesson-no">{lesson.number}</span>
                    <div className="lesson-body">
                      <div className="lesson-titrow">
                        <h4>{lesson.title}</h4>
                        <span className={`lesson-level ${lesson.level.toLowerCase()}`}>{lesson.level}</span>
                      </div>
                      <div className="lesson-meta">
                        <p><span className="lesson-tag">{t("lessons.tagGrammar")}</span>{lesson.grammar}</p>
                        <p><span className="lesson-tag">{t("lessons.tagWords")}</span>{lesson.vocabulary}</p>
                      </div>
                      <div className="lesson-links">
                        <a href={lessonHref} target="_blank" rel="noreferrer"><Play size={12} fill="currentColor" /> {t("lessons.openLesson")}</a>
                        {hasVocabPage && (
                          <a href={vocabHref} target="_blank" rel="noreferrer"><Library size={12} /> {t("lessons.vocabularyTopic")}</a>
                        )}
                        <button className="lesson-practice" onClick={() => practiceLesson(lesson)}>
                          <Dumbbell size={12} /> {t("lessons.practiceWords")}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>
      )}

      {view === "dictionary" && (
        <main className="wrap">
          <div className="page-head">
            <span className="eyebrow"><Library size={13} /> {t("dictionary.eyebrow", { unlocked: dict.unlocked, total: allCards.length })}</span>
            <h1>{t("dictionary.title")}</h1>
            <p>{t("dictionary.desc")}</p>
          </div>
          <div className="toolbar">
            <div className="search">
              <Search size={17} />
              <input value={dictQuery} onChange={(e) => setDictQuery(e.target.value)} placeholder={t("dictionary.searchPlaceholder")} aria-label={t("dictionary.searchLabel")} />
            </div>
          </div>
          <div className="unit-filter">
            <button className={dictLevel === "all" ? "active" : ""} onClick={() => setDictLevel("all")}>{t("common.all")}</button>
            {dict.counts.map((l) => (
              <button key={l.id} className={dictLevel === l.id ? "active" : ""} onClick={() => setDictLevel(l.id)}>
                {l.id} <span className="filter-count">{l.count}</span>
              </button>
            ))}
            <button className={`dict-tricky-chip ${dictMarkedOnly ? "active" : ""}`} onClick={() => setDictMarkedOnly((v) => !v)} aria-pressed={dictMarkedOnly}>
              <Star size={13} /> {t("dictionary.tricky")} <span className="filter-count">{practice.marked.length}</span>
            </button>
          </div>
          <p className="lesson-count">{t(dict.rows.length === 1 ? "dictionary.wordsShownOne" : "dictionary.wordsShownOther", { count: dict.rows.length })}</p>
          {dict.rows.length === 0 ? (
            <div className="empty">
              {dictMarkedOnly && !dictQuery
                ? t("dictionary.noTricky")
                : t("dictionary.noMatch", { query: dictQuery })}
            </div>
          ) : (
            <div className="dict-list">
              {dict.rows.map((c) => {
                const locked = c.deckIndex > reachedIndex;
                const tr = locked ? null : getCardTranslation(locale, c);
                return (
                  <div className={`dict-row${locked ? " locked" : ""}`} key={c.id}>
                    {locked ? (
                      <span className="dict-saylock" aria-hidden><Lock size={15} /></span>
                    ) : (
                      <button className="dict-say" onClick={() => speakGerman(c.de)} aria-label={t("dictionary.hearWord", { word: c.de })}>
                        <Volume2 size={15} />
                      </button>
                    )}
                    <div className="dict-text">
                      <div className="dict-headline">
                        <span className="dict-de">{c.de}</span>
                        {c.plural && !locked && <span className="dict-plural">{t("dictionary.pluralPrefix")}{c.plural}</span>}
                        <span className={`lesson-level ${c.level.toLowerCase()}`}>{c.level} · {t("common.lessonShort", { lesson: c.lesson })}</span>
                      </div>
                      {locked ? (
                        <span className="dict-lockmsg">{t("dictionary.unlocksAt", { level: c.level, lesson: c.lesson })}</span>
                      ) : (
                        <>
                          <span className="dict-en">{tr?.en}</span>
                          {c.example && <span className="dict-ex">{c.example}{tr?.exampleEn ? ` — ${tr.exampleEn}` : ""}</span>}
                          {tr?.note && <span className="dict-note">{tr.note}</span>}
                        </>
                      )}
                    </div>
                    {!locked && (
                      <button
                        className={`dict-mark ${markedSet.has(c.id) ? "on" : ""}`}
                        onClick={() => toggleMark(c.id)}
                        aria-pressed={markedSet.has(c.id)}
                        title={markedSet.has(c.id) ? t("dictionary.markOnTitle") : t("dictionary.markOffTitle")}
                      >
                        <Star size={15} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      {view === "practice" && (
        <main className="wrap">
          <div className="page-head">
            <span className="eyebrow"><Dumbbell size={13} /> {t("practice.focusEyebrow")}</span>
            <h1>{t("practice.title")}</h1>
            <p>{t("practice.desc")}</p>
          </div>
          <Practice focus={focus} onFocusHandled={() => setFocus(null)} planIndex={planIndex} reviewSignal={reviewSignal} />
        </main>
      )}

      {view === "resources" && (
        <main className="wrap">
          <div className="page-head">
            <span className="eyebrow"><BookOpen size={13} /> {t("resources.eyebrow")}</span>
            <h1>{t("resources.title")}</h1>
            <p>{t("resources.desc")}</p>
          </div>
          <div className="skill-grid">
            {localizedSkills.map((skill) => {
              const Icon = skillIcon[skill.id];
              return (
                <article className="skill-card" key={skill.id}>
                  <span className="skill-icon"><Icon size={24} /></span>
                  <h3>{skill.name}</h3>
                  <p>{skill.tagline}</p>
                  <div className="skill-links">
                    {localizedResources.filter((resource) => resource.skill === skill.id).map((resource) => (
                      <a key={resource.id} href={resource.url} target="_blank" rel="noreferrer" title={resource.description}>
                        {resource.name}<ArrowUpRight className="ext" size={15} />
                      </a>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="section-head resources-tips-head">
            <span className="eyebrow"><Sparkles size={13} /> {t("resources.tipsEyebrow")}</span>
            <h2>{t("resources.tipsTitle")}</h2>
            <p>{t("resources.tipsDesc")}</p>
          </div>
          <div className="tip-grid">
            <div className="tip"><span className="tip-no">01</span><h3>{t("resources.tip1Title")}</h3><p>{t("resources.tip1Body")}</p></div>
            <div className="tip"><span className="tip-no">02</span><h3>{t("resources.tip2Title")}</h3><p>{t("resources.tip2Body")}</p></div>
            <div className="tip"><span className="tip-no">03</span><h3>{t("resources.tip3Title")}</h3><p>{t("resources.tip3Body")}</p></div>
            <div className="tip">
              <span className="tip-no">04</span><h3>{t("resources.tip4Title")}</h3>
              <p>{t("resources.tip4Before")}<i>{t("resources.tip4WordTisch")}</i>{t("resources.tip4Middle")}<i>{t("resources.tip4WordDerTisch")}</i>{t("resources.tip4Comma")}<i>{t("resources.tip4WordPlural")}</i>{t("resources.tip4After")}</p>
            </div>
            <div className="tip"><span className="tip-no">05</span><h3>{t("resources.tip5Title")}</h3><p>{t("resources.tip5Body")}</p></div>
            <div className="tip"><span className="tip-no">06</span><h3>{t("resources.tip6Title")}</h3><p>{t("resources.tip6Body")}</p></div>
          </div>

          <div className="about-card">
            <h3>{t("resources.aboutTitle")}</h3>
            <p>{t("resources.aboutP1")}</p>
            <p><b>{t("resources.sourcesLabel")}</b>{t("resources.sourcesBefore")}<a href="https://learngermanoriginal.com/" target="_blank" rel="noreferrer">Learn German Original</a>{t("resources.sourcesBetween")}</p>
            <p><b>{t("resources.disclaimerLabel")}</b>{t("resources.disclaimer")}</p>
            <p><b>{t("resources.contributeLabel")}</b>{t("resources.contributeBefore")}<a href="https://github.com/azizjail2003/Deutsch-start" target="_blank" rel="noreferrer">GitHub</a>{t("resources.contributeMiddle")}<a href="mailto:jailabdelaziz@icloud.com">Abdelaziz Jail</a>{t("resources.contributeAfter")}</p>
          </div>
        </main>
      )}

      {view === "progress" && (() => {
        const pd = progressData;
        const seg = (n: number, total: number) => `${total ? (n / total) * 100 : 0}%`;
        const knownPct = pd.overall.total ? Math.round((pd.overall.knownCount / pd.overall.total) * 100) : 0;
        return (
          <main className="wrap">
            <div className="page-head">
              <span className="eyebrow"><Trophy size={13} /> {t("progress.eyebrow")}</span>
              <h1>{t("progress.title")}</h1>
              <p>{t("progress.desc")}</p>
            </div>

            {pd.seen === 0 ? (
              <div className="prog-empty">
                <Sparkles size={28} />
                <h3>{t("progress.emptyTitle")}</h3>
                <p>{t("progress.emptyDesc")}</p>
                <button className="btn btn-primary" onClick={() => go("practice")}><Dumbbell size={17} /> {t("progress.startPractising")}</button>
              </div>
            ) : (
              <>
                <div className="prog-cards">
                  <div className="prog-stat"><span className="prog-ic"><Zap size={18} /></span><strong>{formatNumber(totalXp)}</strong><span>{t("progress.totalXp")}</span></div>
                  <div className="prog-stat"><span className="prog-ic"><Flame size={18} /></span><strong>{pd.streak}</strong><span>{t("progress.dayStreak")}</span></div>
                  <div className="prog-stat"><span className="prog-ic"><Check size={18} /></span><strong>{pd.overall.knownCount}</strong><span>{t("progress.wordsMastered")}</span></div>
                  <div className="prog-stat"><span className="prog-ic"><Target size={18} /></span><strong>{pd.accuracy}%</strong><span>{t("progress.accuracy")}</span></div>
                </div>

                <section className="prog-section">
                  <div className="prog-sec-head"><h2>{t("progress.courseMastery")}</h2><span>{t("progress.wordsCount", { known: pd.overall.knownCount, total: pd.overall.total, pct: knownPct })}</span></div>
                  <div className="mastery-bar big" aria-hidden="true">
                    <div className="seg known" style={{ width: seg(pd.overall.knownCount, pd.overall.total) }} />
                    <div className="seg learning" style={{ width: seg(pd.overall.learningCount, pd.overall.total) }} />
                  </div>
                  <div className="prog-levels">
                    {pd.byLevel.map((l) => (
                      <div key={l.lvl} className="prog-level">
                        <div className="prog-level-head"><strong>{l.lvl}</strong><span>{l.knownCount}/{l.total}</span></div>
                        <div className="mastery-bar" aria-hidden="true">
                          <div className="seg known" style={{ width: seg(l.knownCount, l.total) }} />
                          <div className="seg learning" style={{ width: seg(l.learningCount, l.total) }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="prog-section">
                  <div className="prog-sec-head">
                    <h2>{t("progress.activity")}</h2>
                    <span>{t(pd.daysActive === 1 ? "progress.daysPractisedOne" : "progress.daysPractisedOther", { count: pd.daysActive })}</span>
                  </div>
                  <div className="heatmap">
                    {pd.cells.map((c) => <span key={c.date} className={`heat${c.active ? " on" : ""}`} title={c.date} />)}
                  </div>
                  <div className="heat-legend"><span>{t("progress.heatStart")}</span><span>{t("progress.heatEnd")}</span></div>
                </section>

                {pd.weak.length > 0 && (
                  <section className="prog-section">
                    <div className="prog-sec-head">
                      <h2>{t("progress.wordsToReview")}</h2>
                      <div className="row-actions">
                        <button className="btn btn-ghost btn-sm" onClick={() => go("dictionary")}><Library size={15} /> {t("progress.allWords")}</button>
                        <button className="btn btn-primary btn-sm" onClick={reviewWeak}><RotateCcw size={15} /> {t("progress.reviewCount", { count: pd.weak.length })}</button>
                      </div>
                    </div>
                    <div className="weak-list">
                      {pd.weak.map((c) => (
                        <div key={c.id} className="weak-item">
                          <strong>{c.de}</strong>
                          <span>{cardMeaning(locale, c)}</span>
                          <em>{c.level} · {t("common.lessonShort", { lesson: c.lesson })}</em>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <section className="prog-section">
                  <div className="prog-sec-head"><h2>{t("progress.badges")}</h2><span>{practice.badges.length}/{BADGES.length}</span></div>
                  <div className="badge-row">
                    {BADGES.map((b) => {
                      const earned = practice.badges.includes(b.id);
                      const copy = badgeCopy(t, b);
                      return <span key={b.id} className={`badge ${earned ? "earned" : ""}`} title={copy.hint}><Award size={14} /> {copy.name}</span>;
                    })}
                  </div>
                </section>
              </>
            )}
          </main>
        );
      })()}

      {view === "settings" && (
        <main className="wrap">
          <div className="page-head">
            <span className="eyebrow"><Settings size={13} /> {t("settings.eyebrow")}</span>
            <h1>{t("settings.title")}</h1>
            <p>{t("settings.desc")}</p>
          </div>

          <div className="settings-grid">
            <section className="set-card">
              <h2><Languages size={17} /> {t("language.label")}</h2>
              <p>{t("language.description")}</p>
              <div className="seg">
                {LOCALES.map((id) => (
                  <button key={id} className={locale === id ? "on" : ""} onClick={() => setLocale(id)} aria-pressed={locale === id}>
                    {LOCALE_LABELS[id]}
                  </button>
                ))}
              </div>
            </section>

            <section className="set-card">
              <h2><Sun size={17} /> {t("settings.themeTitle")}</h2>
              <p>{t("settings.themeDesc")}</p>
              <div className="seg">
                <button className={!dark ? "on" : ""} onClick={() => { if (dark) toggleTheme(); }}><Sun size={15} /> {t("settings.light")}</button>
                <button className={dark ? "on" : ""} onClick={() => { if (!dark) toggleTheme(); }}><Moon size={15} /> {t("settings.dark")}</button>
              </div>
            </section>

            <section className="set-card">
              <h2><Palette size={17} /> {t("settings.accentTitle")}</h2>
              <p>{t("settings.accentDesc")}</p>
              <div className="swatches">
                {ACCENTS.map((a) => {
                  const on = accent === a.value;
                  const label = t(a.labelKey);
                  return (
                    <button
                      key={a.value || "default"}
                      className={`swatch${on ? " on" : ""}`}
                      style={{ ["--sw" as string]: a.value || "#b8860b" } as React.CSSProperties}
                      onClick={() => changeAccent(a.value)}
                      aria-label={label}
                      title={label}
                    >
                      {on && <Check size={14} />}
                    </button>
                  );
                })}
                <label className="swatch swatch-custom" title={t("settings.customColor")}>
                  <Palette size={14} />
                  <input type="color" value={accent || "#b8860b"} onChange={(e) => changeAccent(e.target.value)} aria-label={t("settings.customAccentLabel")} />
                </label>
              </div>
            </section>

            <section className="set-card">
              <h2><Type size={17} /> {t("settings.sizeTitle")}</h2>
              <p>{t("settings.sizeDesc")}</p>
              <div className="seg">
                {SCALES.map((s) => (
                  <button key={s.value} className={uiScale === s.value ? "on" : ""} onClick={() => changeScale(s.value)}>{t(s.labelKey)}</button>
                ))}
              </div>
            </section>

            <section className="set-card">
              <h2><Volume2 size={17} /> {t("sound.title")}</h2>
              <p>{t("settings.soundDesc")}</p>
              <SoundControl sound={sound} volume={volume} onToggle={toggleSound} onVolume={changeVolume} inline />
            </section>

            <section className="set-card set-data">
              <h2><HardDriveDownload size={17} /> {t("settings.dataTitle")}</h2>
              <p>{t("settings.dataDesc")}</p>
              <div className="data-actions">
                <button className="btn btn-primary" onClick={downloadBackup}><Download size={16} /> {t("settings.exportBackup")}</button>
                <button className="btn btn-ghost" onClick={() => restoreRef.current?.click()}><Upload size={16} /> {t("settings.restoreBackup")}</button>
                <button className="btn btn-ghost danger-ghost" onClick={clearData}><Trash2 size={16} /> {t("settings.eraseAll")}</button>
                <input ref={restoreRef} type="file" accept="application/json,.json" hidden onChange={onRestoreFile} />
              </div>
              {dataMsg && <p className={`data-msg ${dataMsg.ok ? "ok" : "err"}`}>{dataMsg.ok ? <Check size={14} /> : <X size={14} />} {dataMsg.text}</p>}
            </section>

            <section className="set-card set-reset">
              <div>
                <h2><RotateCcw size={17} /> {t("settings.resetTitle")}</h2>
                <p>{t("settings.resetDesc")}</p>
              </div>
              <button className="btn btn-ghost" onClick={resetAppearance}><RotateCcw size={16} /> {t("settings.reset")}</button>
            </section>
          </div>
        </main>
      )}

      {planToast && (
        <div className="day-toast" role="status">
          <span className="day-toast-msg"><Trophy size={18} /> {t("plan.dayToast", { day: planToast.day, xp: planToast.xp })}</span>
          <button className="day-toast-undo" onClick={undoPlanDay}><RotateCcw size={14} /> {t("common.undo")}</button>
          <button className="day-toast-x" aria-label={t("common.dismiss")} onClick={() => setPlanToast(null)}><X size={16} /></button>
        </div>
      )}

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title ?? ""}
        message={confirm?.message ?? ""}
        confirmLabel={confirm?.confirmLabel}
        danger={confirm?.danger}
        onConfirm={() => confirm?.onConfirm()}
        onCancel={() => setConfirm(null)}
      />

      <WhatsNew open={whatsNewOpen} items={localizedNews} onClose={dismissWhatsNew} />

      <footer>
        <div className="wrap footer-grid">
          <div className="foot-brand">
            <span className="brand-mark"><Logo /></span>
            <div>
              <strong>Deutsch Start</strong>
              <span className="brand-tagline">{t("footer.tagline")}</span>
              <p><Languages size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />{t("footer.blurb")}</p>
            </div>
          </div>
          <div className="foot-meta">
            <p>{t("footer.creditsBefore")}<a href="mailto:jailabdelaziz@icloud.com">Abdelaziz Jail</a>{t("footer.creditsMiddle")}<a href="https://github.com/azizjail2003/Deutsch-start" target="_blank" rel="noreferrer">GitHub</a>{t("footer.creditsAfter")}</p>
            <p>{t("footer.sourcesBefore")}<a href="https://learngermanoriginal.com/" target="_blank" rel="noreferrer">Learn German Original</a>{t("footer.sourcesAfter")}</p>
            <p className="foot-disclaimer">{t("footer.disclaimer")}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
