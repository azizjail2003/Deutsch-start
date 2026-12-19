import { levels, resources, skills } from "@/data/german";
import type { LevelTranslation, ResourceTranslation, SkillTranslation } from "../types";

export const enLevelTranslations: Record<string, LevelTranslation> = Object.fromEntries(
  levels.map((level) => [level.id, { tag: level.tag, blurb: level.blurb, focus: level.focus }]),
);

export const enSkillTranslations: Record<string, SkillTranslation> = Object.fromEntries(
  skills.map((skill) => [skill.id, { name: skill.name, tagline: skill.tagline }]),
);

export const enResourceTranslations: Record<string, ResourceTranslation> = Object.fromEntries(
  resources.map((resource) => [resource.id, { name: resource.name, description: resource.description }]),
);