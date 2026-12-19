import type { LevelTranslation, ResourceTranslation, SkillTranslation } from "../types";

export const zhCNLevelTranslations: Record<string, LevelTranslation> = {
  A1: {
    tag: "初学者",
    blurb: "从最初的单词、现在时、冠词和日常情境开始。",
    focus: "问候 · 数字 · der/die/das · 格 · 日常生活",
  },
  A2: {
    tag: "初级",
    blurb: "从句、形容词词尾、比较级、过去时和被动语态。",
    focus: "dass / weil / wenn · 形容词词尾 · 过去时 · 被动语态",
  },
  B1: {
    tag: "中级",
    blurb: "反身动词、分词、进阶连接词和第二虚拟式。",
    focus: "反身动词 · da-/wo- 复合词 · 第二虚拟式 · 观点表达",
  },
};

export const zhCNSkillTranslations: Record<string, SkillTranslation> = {
  grammar: { name: "语法", tagline: "从第一天起就能造出正确的句子。" },
  vocabulary: { name: "词汇", tagline: "结合冠词、复数和语境学习单词。" },
  listening: { name: "听力", tagline: "用真实、自然的德语训练耳朵。" },
  speaking: { name: "口语", tagline: "练习发音、跟读并录下自己的声音。" },
  writing: { name: "写作", tagline: "写简短文本并即时检查。" },
  exam: { name: "考试与练习", tagline: "巩固每日所学，为 A1 考试做准备。" },
};

export const zhCNResourceTranslations: Record<string, ResourceTranslation> = {
  "lgo-a1": {
    name: "Learn German Original A1",
    description: "65 节结构化的 A1 课程，包含语法讲解、词汇和练习纸。是这份学习路线的主干。",
  },
  "dw-hub": {
    name: "DW – Deutsch lernen",
    description: "德国之声的免费课程中心：分级课程、语法与分级测试，覆盖 A1–C 各级别。",
  },
  nicos: {
    name: "Nicos Weg A1 (DW)",
    description: "德国之声官方入门课程，跟随尼科的故事——在真实情境中学语法。",
  },
  "lgo-vocab": {
    name: "Learn German Original – 词汇",
    description: "按主题划分的入门词汇，每个主题都配有课程和练习纸。",
  },
  "dict-cc": {
    name: "dict.cc 词典",
    description: "快速的德英词典，显示名词的性、复数和例句用法。",
  },
  "easy-german": {
    name: "Easy German",
    description: "友好的街头采访，配德语和英语字幕。非常适合接触真实口语。",
  },
  "nicos-movie": {
    name: "Nicos Weg A1 – 完整电影",
    description: "一口气看完整个 A1 故事，进行沉浸式学习。",
  },
  "nicos-playlist": {
    name: "Nicos Weg A1 – 播放列表",
    description: "按顺序观看所有入门剧集，适合每天进行短时听力训练。",
  },
  youglish: {
    name: "YouGlish 德语",
    description: "在成千上万段真实视频片段中听任意德语单词或短语的发音。",
  },
  vocaroo: {
    name: "Vocaroo",
    description: "立即录制并回放一段简短的口语尝试——无需账户。",
  },
  languagetool: {
    name: "LanguageTool（德语）",
    description: "检查德语写作中的拼写、大小写和语法。",
  },
  duolingo: {
    name: "Duolingo 德语",
    description: "通过简短的每日练习保持习惯——它是补充，不是你的主课程。",
  },
  goethe: {
    name: "歌德学院 A1 练习",
    description: "歌德学院官方 A1（Start Deutsch 1）练习材料和模拟考试。",
  },
};