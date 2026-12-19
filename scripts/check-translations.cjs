/* eslint-disable @typescript-eslint/no-require-imports */
// Translation completeness checker for the Deutsch Start i18n layer.
// Runs with plain Node (uses the already-installed TypeScript compiler API to load TS data).
// Usage: node scripts/check-translations.cjs

const fs = require("fs");
const path = require("path");
const Module = require("module");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");

function compile(module, filename) {
  const source = fs.readFileSync(filename, "utf8");
  const out = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
      resolveJsonModule: true,
    },
    fileName: filename,
  });
  module._compile(out.outputText, filename);
}

require.extensions[".ts"] = compile;
require.extensions[".tsx"] = compile;

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function patchedResolve(request, parent, isMain, options) {
  if (typeof request === "string" && request.startsWith("@/")) {
    const target = path.join(root, request.slice(2));
    return originalResolve.call(this, target, parent, isMain, options);
  }
  return originalResolve.call(this, request, parent, isMain, options);
};

function load(rel) {
  return require(path.join(root, rel));
}

const { en } = load("lib/i18n/locales/en.ts");
const { zhCN } = load("lib/i18n/locales/zh-CN.ts");
const localeIndex = load("lib/i18n/index.ts");
const { lessons, levels, skills, resources } = load("data/german.ts");
const { allCards } = load("data/flashcards.ts");
const { VERB_PARADIGMS } = load("data/conjugation.ts");
const translationIndex = load("data/translations/index.ts");
const { translationTables } = translationIndex;

const errors = [];
const warnings = [];
const info = [];
function fail(msg) { errors.push(msg); }
function warn(msg) { warnings.push(msg); }

// ---------------------------------------------------------------------------
// 1. UI dictionary parity, non-empty strings, placeholder parity
// ---------------------------------------------------------------------------
function flatten(value, prefix = "", out = {}) {
  for (const [key, child] of Object.entries(value)) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (typeof child === "string") out[next] = child;
    else if (child && typeof child === "object") flatten(child, next, out);
    else fail(`UI key "${next}" is not a string or object (got ${typeof child}).`);
  }
  return out;
}
function placeholders(text) {
  return Array.from(text.matchAll(/\{(\w+)\}/g), (m) => m[1]).sort();
}

const enFlat = flatten(en);
const zhFlat = flatten(zhCN);
const enKeys = new Set(Object.keys(enFlat));
const zhKeys = new Set(Object.keys(zhFlat));
// Spacer keys that are intentionally empty in one locale to keep sentence order natural.
// Each entry must state why an empty string is correct; all other keys must be non-empty.
const INTENTIONAL_EMPTY_UI_VALUES = new Map([
  ["home.heroLine2Before", "zh-CN has no article before the emphasized word; h1 reads 从零开始，清清楚楚学德语。"],
]);
for (const key of enKeys) if (!zhKeys.has(key)) fail(`UI key missing in zh-CN: ${key}`);
for (const key of zhKeys) if (!enKeys.has(key)) fail(`UI key missing in en: ${key}`);
for (const key of enKeys) {
  if (!enFlat[key].trim() && !INTENTIONAL_EMPTY_UI_VALUES.has(key)) fail(`Empty English UI value: ${key}`);
  if (!zhKeys.has(key)) continue;
  if (!zhFlat[key].trim() && !INTENTIONAL_EMPTY_UI_VALUES.has(key)) fail(`Empty Chinese UI value: ${key}`);
  const pe = placeholders(enFlat[key]).join(",");
  const pz = placeholders(zhFlat[key]).join(",");
  if (pe !== pz) fail(`Placeholder mismatch at UI key "${key}": en={${pe}} zh-CN={${pz}}`);
}
info.push(`UI keys: ${enKeys.size} English / ${zhKeys.size} zh-CN (${errors.length ? "issues found so far" : "keys match"})`);

// 1b. Every static t("key", { ... }) call must pass exactly the placeholders the
//     English template expects (catches things like "{pace}" never being supplied).
const callScanFiles = [
  "app/page.tsx",
  "components/Practice.tsx",
  "components/ConfirmDialog.tsx",
  "components/SoundControl.tsx",
  "components/WhatsNew.tsx",
  "lib/i18n/content.ts",
];
for (const rel of callScanFiles) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) continue;
  const src = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, rel.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "t" &&
      node.arguments.length >= 1 &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      const key = node.arguments[0].text;
      const template = enFlat[key];
      if (template === undefined) {
        fail(`Unknown translation key "${key}" used in ${rel}`);
      } else {
        const need = placeholders(template);
        const passed = new Set();
        const varsArg = node.arguments[1];
        if (varsArg && ts.isObjectLiteralExpression(varsArg)) {
          for (const prop of varsArg.properties) {
            if (ts.isShorthandPropertyAssignment(prop)) passed.add(prop.name.text);
            else if (prop.name && (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name))) passed.add(prop.name.text);
          }
        }
        for (const name of need) {
          if (!passed.has(name)) fail(`Missing placeholder "${name}" in t("${key}", …) in ${rel}`);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}
info.push(`Static t() calls checked in ${callScanFiles.length} UI files`);

// ---------------------------------------------------------------------------
// 2. Course / card / conjugation / catalog completeness through the shared maps
// ---------------------------------------------------------------------------
function checkMap(label, sourceIds, localeMaps, requiredFields, sourceFieldCheck) {
  const sourceSet = new Set(sourceIds);
  if (sourceSet.size !== sourceIds.length) {
    const seen = new Set();
    sourceIds.forEach((id) => { if (seen.has(id)) fail(`${label} source has duplicate id: ${id}`); seen.add(id); });
  }
  for (const locale of ["en", "zh-CN"]) {
    const map = localeMaps[locale] || {};
    for (const id of sourceIds) {
      const entry = map[id];
      if (!entry) { fail(`${label} [${locale}] missing id: ${id}`); continue; }
      for (const field of requiredFields) {
        const value = entry[field];
        const sourceRequires = sourceFieldCheck ? sourceFieldCheck(id, field) : true;
        if (sourceRequires && (typeof value !== "string" || !value.trim())) {
          fail(`${label} [${locale}] "${id}" has empty/missing field: ${field}`);
        }
      }
    }
    for (const id of Object.keys(map)) {
      if (!sourceSet.has(id)) fail(`${label} [${locale}] orphan key not present in source: ${id}`);
    }
  }
}

// Lessons
checkMap("lessons", lessons.map((l) => l.id), translationTables.lessons, ["title", "grammar", "vocabulary"]);
const lessonIdSet = new Set(lessons.map((l) => l.id));
if (lessonIdSet.size !== lessons.length) fail("Lessons contain duplicate stable ids.");
for (const level of ["A1", "A2", "B1"]) {
  const srcCount = lessons.filter((l) => l.level === level).length;
  const zhCount = lessons.filter((l) => l.level === level && translationTables.lessons["zh-CN"][l.id]).length;
  info.push(`Lessons ${level}: ${zhCount}/${srcCount} zh-CN translations`);
}

// Cards
const cardById = new Map(allCards.map((c) => [c.id, c]));
checkMap(
  "cards",
  allCards.map((c) => c.id),
  translationTables.cards,
  ["en", "exampleEn", "note"],
  (id, field) => {
    const card = cardById.get(id);
    if (!card) return false;
    if (field === "exampleEn") return card.exampleEn !== undefined;
    if (field === "note") return card.note !== undefined;
    return true;
  },
);
for (const card of allCards) {
  if (card.example && card.exampleEn === undefined) {
    warn(`Source card "${card.id}" has German example but no English exampleEn: ${card.de}`);
  }
  const zh = translationTables.cards["zh-CN"][card.id];
  if (zh) {
    if (card.example && !zh.exampleEn) fail(`Card "${card.id}" has a German example but its zh-CN example translation is missing.`);
  }
}
// Check that no German content was overwritten into the translation maps.
for (const [id, entry] of Object.entries(translationTables.cards["zh-CN"])) {
  const card = cardById.get(id);
  if (!card) continue;
  if (entry.en === card.en && /^[\x00-\x7F]+$/.test(entry.en)) {
    warn(`zh-CN card "${id}" meaning is identical to the English source (possible untranslated value): "${entry.en}"`);
  }
}
info.push(`Flashcards: ${Object.keys(translationTables.cards["zh-CN"]).length}/${allCards.length} zh-CN entries; examples: ${allCards.filter((c) => c.example).length}, notes: ${allCards.filter((c) => c.note).length}`);

// Conjugations
const paradigmById = new Map(VERB_PARADIGMS.map((v) => [v.infinitive, v]));
checkMap(
  "conjugations",
  VERB_PARADIGMS.map((v) => v.infinitive),
  translationTables.conjugations,
  ["en", "hint"],
  (id, field) => (field === "hint" ? Boolean(paradigmById.get(id)?.hint) : true),
);
info.push(`Conjugation verbs: ${Object.keys(translationTables.conjugations["zh-CN"]).length}/${VERB_PARADIGMS.length} zh-CN entries`);

// Catalog: levels / skills / resources
checkMap("levels", levels.map((l) => l.id), translationTables.levels, ["tag", "blurb", "focus"]);
checkMap("skills", skills.map((s) => s.id), translationTables.skills, ["name", "tagline"]);
checkMap("resources", resources.map((r) => r.id), translationTables.resources, ["name", "description"]);
info.push(`Catalog: ${levels.length} levels, ${skills.length} skills, ${resources.length} resources checked`);

// ---------------------------------------------------------------------------
// 3. Placeholder check for UI keys in rendered components (no literal English
//    aria-label / title / placeholder; no leftover hard-coded UI labels)
// ---------------------------------------------------------------------------
const ALLOWED_JSX_TEXT = [
  /^Deutsch\s*$/,
  /^Start$/,
  /^Deutsch Start$/,
  /^Learn German Original$/,
  /^GitHub$/,
  /^Abdelaziz Jail$/,
];
const scanFiles = [
  "app/page.tsx",
  "components/Practice.tsx",
  "components/ConfirmDialog.tsx",
  "components/SoundControl.tsx",
  "components/WhatsNew.tsx",
];
for (const rel of scanFiles) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) continue;
  const src = fs.readFileSync(file, "utf8");
  // Direct hard-coded strings on user-visible attributes.
  for (const m of src.matchAll(/\b(?:aria-label|title|placeholder)="([^"]+)"/g)) {
    fail(`Hard-coded English attribute in ${rel}: ${m[1]}`);
  }
  // Visible JSX text between tags (excluding expressions/braces/URLs).
  const lines = src.split(/\r?\n/);
  lines.forEach((line, idx) => {
    const noComments = line.replace(/\/\/.*$/, "");
    for (const m of noComments.matchAll(/>([^<>{}]*[A-Za-z]{3,}[^<>{}]*)</g)) {
      // Ignore comparison / arrow operators such as "=>" and "<=" that only look like JSX tags.
      if (noComments[m.index - 1] === "=" || noComments[m.index + m[0].length] === "=") continue;
      const text = m[1].trim().replace(/\s+/g, " ");
      if (!text) continue;
      if (ALLOWED_JSX_TEXT.some((re) => re.test(text))) continue;
      // Ignore code-ish fragments (arrows, JS operators) and CSS/template syntax.
      if (/[=;{}()]|=>|&&|\|\||\?\?/.test(text)) continue;
      fail(`Possible hard-coded visible text in ${rel}:${idx + 1}: "${text}"`);
    }
  });
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
info.forEach((line) => console.log(`  ${line}`));
if (warnings.length) {
  console.log(`\nWarnings (${warnings.length}):`);
  warnings.slice(0, 40).forEach((w) => console.log(`  - ${w}`));
  if (warnings.length > 40) console.log(`  ... and ${warnings.length - 40} more`);
}
if (errors.length) {
  console.error(`\nTranslation checks FAILED with ${errors.length} issue(s):`);
  errors.slice(0, 100).forEach((e) => console.error(`  - ${e}`));
  if (errors.length > 100) console.error(`  ... and ${errors.length - 100} more`);
  process.exit(1);
}
console.log("\nTranslation checks passed: UI keys, lessons, flashcards, examples, notes, conjugations and catalog are complete and consistent.");
// Silence unused warning for localeIndex (loaded to verify it compiles cleanly).
void localeIndex;