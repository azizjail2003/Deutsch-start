# Deutsch Start 简体中文本地化审核清单

> 审核对象：`https://github.com/azizjail2003/Deutsch-start`（本地仓库 `Deutsch-start`）
> 目标语言：English（默认、完整保留）+ 简体中文（zh-CN）
> 审核日期：2026-12-19
> 说明：本文件区分「已完成并有自动检查支撑」与「仍需人工语言学复核」的内容，不把未确认项标记为已完成。

## 1. 翻译覆盖范围

| 模块 | 源规模 | 简体中文覆盖 | 依据 |
| --- | --- | --- | --- |
| UI 文案字典 | 455 个键 | 455 / 455（100%） | `lib/i18n/locales/en.ts` / `zh-CN.ts`，脚本双向比对键名与占位符 |
| A1 课程 | 65 节 | 65 / 65（100%） | `data/translations/zh-CN/lessons.ts` |
| A2 课程 | 50 节 | 50 / 50（100%） | 同上 |
| B1 课程 | 27 节 | 27 / 27（100%） | 同上 |
| 课程合计 | 142 节 | 142 / 142（100%） | 含 `title`、`grammar`、`vocabulary` 三个源字段 |
| Flashcards 词卡 | 1456 张 | 1456 / 1456（100%） | `data/translations/zh-CN/flashcards*.ts` 聚合 |
| 词卡例句翻译 | 832 条例句 | 832 / 832（100%） | `exampleEn` 字段逐条翻译 |
| 词卡备注翻译 | 270 条备注 | 270 / 270（100%） | `note` 字段逐条翻译 |
| 动词变位释义与提示 | 46 个动词 | 46 / 46（100%） | `data/translations/zh-CN/conjugation.ts` |
| 级别目录 | 3 个级别 | 3 / 3（100%） | `data/translations/zh-CN/catalog.ts` |
| 技能目录 | 6 项技能 | 6 / 6（100%） | 同上 |
| 资源目录 | 13 个资源 | 13 / 13（100%） | 同上 |
| 练习系统 | 9 种模式 | 9 / 9（100%） | 词卡、单项选择、拼写、动词变位、填空、听写、der/die/das、听力、配对 |
| 其他界面 | 首页、导航、学习计划、课程、词典、练习、进度、资源、设置、弹窗、声音、新功能、页脚 | 已覆盖 | 见 `app/page.tsx`、`components/*`、`lib/i18n/content.ts` |

UI 字典覆盖分组：meta、language、nav、header、common、footer、home、plan、lessons、dictionary、practice、progress、resources、settings、confirm、whatsNew、sound、badges。

## 2. 已完成的翻译内容

- **UI 与交互文案**：导航栏、按钮、占位符、空状态、错误提示、确认弹窗、新功能弹窗、声音控制、设置页、导入导出反馈、学习计划、学习进度、词典、资源页、页脚与免责声明。
- **课程内容**：A1/A2/B1 全部 142 节的标题、语法主题、词汇主题；通过稳定课程 ID（`a1-lesson-001` 格式）与英文源数据关联。
- **语法讲解**：原项目每节课的 `grammar` 字段为简短主题说明；中文保持原结构、不扩写、不新增规则、不压缩知识点。所有语法主题与示例均保留德语原词。
- **Flashcards**：全部 1456 张词卡的中文释义、832 条例句翻译、270 条备注翻译。原始德语词、词性、复数、例句、例句英文（`en` / `exampleEn`）保持不变。
- **名词性别信息**：通过原始 `der` / `die` / `das` 冠词、词典词头与 `type: noun` 标签保留；未删除德语性别信息。中文释义本身不重复追加“（阳性）”属于展示方式选择，见第 5 节待确认项。
- **动词变位**：46 个动词的英文释义和变位提示均已中文化；变位形式、人称、示例（如 `a → ä：du fährst、er fährt`）保持德语原样。
- **目录内容**：级别介绍、技能介绍、资源标题/说明/标签均已中文化。
- **练习系统**：9 种模式全部接入本地化展示；判题、评分、SRS 间隔、错题记录、连续学习、徽章、学习计划均保持原逻辑。练习会话快照渲染时按当前语言动态取释义，因此会话进行中切换语言也能立即更新界面。
- **语言切换与持久化**：设置页「语言」卡片与顶部快捷切换均可即时切换 English ↔ 简体中文；语言单独保存于 `deutsch-start-language`，刷新后保持；首次访问默认 English。
- **旧数据兼容**：不修改既有 localStorage key，也不向学习进度数据结构写入语言字段；旧版备份（不含语言键）可导入，导入后不会重置当前语言选择。

## 3. 术语与翻译约定

| 英文/德语术语 | 本项目中文译法 | 说明 |
| --- | --- | --- |
| Nominativ | 第一格（主格） | 语法讲解中统一使用「第一格」；必要时保留主格说明 |
| Akkusativ | 第四格（宾格） | 统一使用「第四格」 |
| Dativ | 第三格（与格） | 统一使用「第三格」 |
| Genitiv | 第二格（属格） | 统一使用「第二格」；个别词卡备注出现「属格」，作为同义说明 |
| Artikel | 冠词 | — |
| Definite Article | 定冠词 | — |
| Indefinite Article | 不定冠词 | — |
| Verb / Noun / Adjective / Adverb | 动词 / 名词 / 形容词 / 副词 | — |
| Pronoun / Preposition / Conjunction | 代词 / 介词 / 连词 | — |
| Infinitive | 不定式 | — |
| Partizip II | 第二分词 | 与「过去分词」相比优先使用德语教学常用「第二分词」 |
| Perfekt | 现在完成时 | 采用中文德语教学常用名称；原列表参考为「完成时」，见待确认项 |
| Präteritum | 过去时 | 统一使用「过去时」 |
| Präsens | 现在时 | — |
| Futur I | 第一将来时 / 将来时 | 按语境使用 |
| Modalverb | 情态动词 | — |
| Trennbare Verben | 可分动词 | — |
| Untrennbare Verben | 不可分动词 | — |
| Reflexive Verben | 反身动词 | — |
| Konjugation | 动词变位 | — |
| Deklination | 变格 | — |
| Plural / Singular | 复数 / 单数 | — |
| Word Order | 语序 | — |
| Subordinate Clause / Main Clause | 从句 / 主句 | — |
| Konjunktiv II | 第二虚拟式 | 过去时形式说明为「过去时第二虚拟式」或「第二虚拟式过去时」，见待确认项 |
| Passiv | 被动语态 / 被动 | 按语境使用 |

其他约定：

- 德语学习内容（德语词、德语例句、变位形式、语法示例）一律保留原文。
- 品牌名 `Deutsch Start`、`Learn German Original`、`GitHub`、作者名 `Abdelaziz Jail` 保留原文。
- 资源名称（如 `DW – Deutsch lernen`、`Nicos Weg A1`、`dict.cc`、`YouGlish`）保留品牌名，说明文字翻译为中文。
- 中文标点使用全角标点；界面中的术语与中文文案保持一致。

## 4. 自动化检查结果

执行命令（项目根目录）：

```bash
node scripts/check-translations.cjs
# 或：pnpm check:translations
```

最近一次结果（exit 0）：

```text
UI keys: 455 English / 455 zh-CN (keys match)
Static t() calls checked in 6 UI files
Lessons A1: 65/65 zh-CN translations
Lessons A2: 50/50 zh-CN translations
Lessons B1: 27/27 zh-CN translations
Flashcards: 1456/1456 zh-CN entries; examples: 832, notes: 270
Conjugation verbs: 46/46 zh-CN entries
Catalog: 3 levels, 6 skills, 13 resources checked

Translation checks passed: UI keys, lessons, flashcards, examples, notes, conjugations and catalog are complete and consistent.
```

检查项包括：

1. **UI 翻译键完整性**：英文与中文键名双向比对，缺失/多余键直接报错。
2. **UI 值非空检查**：除明确登记的语序占位键（`home.heroLine2Before`，中文无需冠词）外，不允许空字符串。
3. **占位符一致性**：英文与中文模板的 `{placeholder}` 集合必须一致；并扫描 UI 文件中静态 `t("key", { ... })` 调用，确认调用方传入了模板所需全部占位符（本次曾借此发现并修复 `plan.dayLessonsOne/Other` 的 `{pace}` → `{time}` 问题）。
4. **课程完整性**：142 个课程 ID 全部存在中文映射，无缺失、无重复、无孤儿键，`title` / `grammar` / `vocabulary` 非空。
5. **词卡完整性**：1456 张词卡全部存在中文映射，无缺失、无重复 ID、无无法关联的翻译数据。
6. **例句与备注完整性**：源词卡存在 `example` 时，必须提供 `exampleEn` 中文翻译；存在 `note` 时，必须提供中文 `note`。目前 832 条例句与 270 条备注全部覆盖。
7. **动词变位与目录完整性**：46 个动词的 `en` / `hint`，3 个级别、6 个技能、13 个资源全部映射。
8. **硬编码英文扫描**：扫描 `app/page.tsx` 与 `components/*.tsx` 中的可见英文文本与 `aria-label` / `placeholder` / `title` 属性，排除德语原词、品牌名、技术标识、箭头/比较运算符等误报后，无待处理项。
9. **疑似未翻译提示**：脚本包含对中文词卡英文源字段的启发式检查；已人工抽查确认剩余英文仅存在于应保留的德语/英文源字段或专有名词中。

其他验证：

- `pnpm typecheck`（`tsc --noEmit`）：**通过，exit 0**。
- `pnpm build`（Next.js 15.5.19 生产构建）：**通过，exit 0**，8 个静态页面生成成功，`/` 首屏 JS 约 241 kB。
- **字体离线化**：原项目依赖 `next/font/google` 在构建时联网下载字体；本次将 Inter 与 Fraunces 拉丁字体打包到 `app/fonts/` 并改用 `next/font/local`，使生产构建不依赖 Google Fonts 网络可达性，同时保留原字体与 CSS 变量设计。两款字体均采用 SIL Open Font License 1.1，授权文本位于 `app/fonts/LICENSE-Inter.txt` 与 `app/fonts/LICENSE-Fraunces.txt`。
- **浏览器交互测试**（本地生产构建，Chromium 1280×900 桌面端与 390×844 移动端）：
  - 默认英文首次加载正常；切换中文后首页、导航、计划、课程、词典、练习、进度、资源、设置立即更新。
  - 刷新后语言保持；页面 `lang`、`title`、meta description 与所选语言一致。
  - 在练习进行中切换语言，界面即时更新且会话不中断。
  - 课程搜索中文关键词、级别筛选正常；词典中文释义搜索正常。
  - 9 种练习模式均进入验证：词卡翻面与评分、单项选择判题、拼写输入判题、动词变位判题、填空、听写、der/die/das、听力、配对；自定义组合练习可启动；错题复习与到期词复习可启动；判题仍针对德语答案，未因 UI 语言改变考查目标。
  - 导出/导入：无效 JSON 显示中文错误提示；旧版备份（无语言字段）导入成功且确认弹窗中文化，重新加载后数据恢复、当前语言保持。
  - 旧 localStorage 数据：手写旧版学习计划与练习状态（`deutsch-start-plan-v1` / `deutsch-start-practice-v1`）升级后正常读取，学习进度、SRS、错题、难记词、XP、徽章均保留。
  - 响应式布局审计：8 个视图 × 2 个视口，共 16 组检查，均无横向溢出、无超出视口且未被裁剪的元素、无未替换的 `{placeholder}` 文本；桌面端中英文导航均为单行且不与右侧操作区重叠。
  - 说明：移动端测试为 Chromium 设备模拟（390×844），未在真实 iOS/Android 设备上人工验证触控与滚动惯性。

## 5. 待人工审核内容（尚未视为 100% 定稿）

以下项目已按原英文内容翻译，但存在多种可接受译法或轻微语义取舍，建议中文母语德语教学审校者抽检：

1. **Perfekt 译名**
   - 当前统一译为「现在完成时」，符合中文德语教学常用说法；需求参考表写的是「完成时」。
   - 若需要严格与参考表一致，可全局替换相关课程标题/语法说明中的「现在完成时」（涉及约 13 处）。
2. **Konjunktiv II der Vergangenheit**
   - 当前译为「过去时第二虚拟式」（`B1-24-0`），也有教材称「第二虚拟式过去时」或「第二虚拟式完成时」。未改动原文括注 `hätte/wäre + Partizip II`。
3. **英文近义释义合并为单一中文词**
   - 英文原文用斜杠列出近义词或同一概念的不同英语说法时，中文按语境合并为自然表达。启发式扫描给出 72 条候选（该规则也会把 `Stop here, please.` 这类带逗号的完整句计入，因此 72 不是严格的“多义词”数量）；其中绝大多数是英语同义词（如 `surname / last name → 姓氏`、`ill / sick → 生病的`、`also / too → 也`）。
   - 需要重点人工确认的代表条目：
     - `A1-45-3`：`Ich habe gemacht.` — `I did / made.` → `我做了。`（`machen` 兼有“做/制作”，中文单译“做了”较概括）
     - `A2-25-0`：`machte (← machen)` — `did / made` → `做了（← machen）`
     - `A1-59-2`：`die Praxis` — `the doctor's office / practice` → `诊所`（`Praxis` 也有“执业/诊所”含义）
     - `A2-29-6`：`der Verkehr` — `the traffic / transport` → `交通`
     - `A1-52-5`：`gefallen` — `to please / to like` → `使喜欢`
     - `A1-56-7`：`Halten Sie hier, bitte.` — `Stop here, please.` → `请在这里停一下。`（已避免译成“停车”而偏向“靠边停”，仍建议复核）
     - `B1-19-5`：`die Werbung` — `the advertising / commercial` → `广告`
     - `B1-26-7`：`die Anrede` — `the salutation / form of address` → `称呼语`
     - `A1-48-10`：`der Einkaufswagen` — `the shopping trolley / cart` → `购物车`
     - `A2-44-8`：`froh` — `glad / happy` → `高兴的`
     - `A2-48-3`：`besichtigen` — `to visit / view (sights)` → `参观（景点）`
   - 如需逐条保留英语多释义的层次，可对这 72 条做二次人工润色。
4. **名词性别的呈现方式**
   - 当前通过 `der/die/das`、词性标签与复数展示保留德语名词性别，没有在中文释义后额外追加「（阳性/阴性/中性）」。
   - 若希望词卡中文释义行也显式带词性，例如「桌子（阳性）」，可在不改德语源数据的前提下给 `CardTranslation.en` 追加括号标注；需要产品层面确认展示风格。
5. **原文本身的现象（未擅自修正）**
   - 首页营销数字原文为 `~900 flashcards`，而实际词卡数据为 1456 张；中文沿用原文 `~900`，未改写原项目文案。
   - 个别原英文例句为意译（例如 `Auf Wiederhören` 的英文例句 `Thank you, goodbye!`），中文忠实地翻译了英文与德语句子的实际含义，未改动源英文数据。
   - 原始英文中存在英式/美式英语混用（如 `trousers / pants`、`timetable / schedule`），中文统一为中性常用词。
6. **未进行的外部语言学审校**
   - 本次翻译以仓库内英文原文为唯一改写依据，未使用外部资料替换课程知识点；未引入外部词典版权内容。
   - 建议上线前由具备德语教学经验的中文母语审校者抽查 A2/B1 语法术语、72 条近义词合并项与 270 条词卡备注。

## 6. 扩展新语言的步骤

未来增加 Deutsch、Español、Français 等语言时，不需要修改学习算法或旧数据：

1. 在 `lib/i18n/types.ts` 的 `LOCALES` 中加入语言代码，并在 `LOCALE_LABELS` 中登记语言名称。
2. 在 `lib/i18n/locales/` 新建 `<locale>.ts`，以 `UiDictionary` 类型约束全部 UI 键，并补充翻译。
3. 在 `lib/i18n/index.ts` 的 `dictionaries` 中注册该字典。
4. 在 `data/translations/<locale>/` 下新增：
   - `lessons.ts`（课程 ID → title/grammar/vocabulary）
   - `flashcards*.ts` + `flashcards.ts`（卡片 ID → en/exampleEn/note）
   - `conjugation.ts`（动词 → en/hint）
   - `catalog.ts`（级别/技能/资源）
5. 在 `data/translations/index.ts` 的 `translationTables` 与 `getCardTranslation` / `localizeLesson` 等映射中注册新语言。
6. 运行 `node scripts/check-translations.cjs` 与 `pnpm typecheck` / `pnpm build`；缺失翻译会回退英文并在非生产环境发出警告，不会显示 `undefined` 或空白，也不会丢失课程/词卡。