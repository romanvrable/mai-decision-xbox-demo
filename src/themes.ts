export interface ThemeDefinition {
  readonly id: string;
  readonly index: number;
  readonly label: string;
  readonly criteria: string;
  readonly targetCount: number;
  readonly franchiseContext: string;
}

/**
 * Exact 12 themes from the Microsoft Ignite 2026 Xbox Research demo
 * ("Player feedback, sorted into themes"), ordered top-to-bottom as shown on stage.
 * Target counts match the 605-item waffle-bar proportions on the final "Done 605" frame.
 */
export const XBOX_THEMES: readonly ThemeDefinition[] = [
  {
    id: "open_world",
    index: 0,
    label: "Love cruising the beautiful open world",
    criteria: "Praise for driving, exploring, cruising, scenery, lighting, weather, or soaking in the open-world map.",
    targetCount: 95,
    franchiseContext: "Open-world racer showcase",
  },
  {
    id: "classic_remake",
    index: 1,
    label: "A classic, faithfully remade",
    criteria: "Appreciation that a beloved classic game or campaign remake stays faithful to the original feel while modernizing visuals and controls.",
    targetCount: 54,
    franchiseContext: "Classic campaign remake",
  },
  {
    id: "new_world_hype",
    index: 2,
    label: "Hyped for a brand-new world",
    criteria: "Excitement and anticipation for a brand-new dimension, realm, biome, or fresh world to discover.",
    targetCount: 99,
    franchiseContext: "Sandbox dimension reveal",
  },
  {
    id: "cute_look",
    index: 3,
    label: "Love the colourful, cute look",
    criteria: "Affection for cute creatures, adorable pets/bunnies, vibrant colors, charming art direction, or cozy visual style.",
    targetCount: 30,
    franchiseContext: "Creature & art showcase",
  },
  {
    id: "new_caves",
    index: 4,
    label: "Buzz for a new game and new caves",
    criteria: "Specific excitement about underground caves, caverns, subterranean biomes, or showcase announcements combining new game updates with cave exploration.",
    targetCount: 27,
    franchiseContext: "Underground & showcase update",
  },
  {
    id: "depth_rewards",
    index: 5,
    label: "Want depth and rewards to chase",
    criteria: "Requests for deeper progression, meaningful endgame grind, rare loot, mastery challenges, or worthwhile rewards to unlock.",
    targetCount: 30,
    franchiseContext: "Progression & endgame feedback",
  },
  {
    id: "older_world_first",
    index: 6,
    label: "Hoped an older world came first",
    criteria: "Wishing an existing older dimension, legacy realm, or long-neglected region had been updated before adding a brand-new one.",
    targetCount: 42,
    franchiseContext: "Legacy dimension debate",
  },
  {
    id: "curious_how_when",
    index: 7,
    label: "Curious how and when to get there",
    criteria: "Questions about release date, portal mechanics, unlock requirements, Game Pass timing, or how players actually enter the new area.",
    targetCount: 30,
    franchiseContext: "Access & launch questions",
  },
  {
    id: "smoother_devices",
    index: 8,
    label: "Asks for smoother play on more devices",
    criteria: "Feedback about FPS drops, PC optimization, VRAM/shader stutter, handheld compatibility, Series S performance, or cloud/mobile playability.",
    targetCount: 21,
    franchiseContext: "Performance & device reach",
  },
  {
    id: "city_mountain_roads",
    index: 9,
    label: "Wanted more city and mountain roads",
    criteria: "Desire for denser urban streets, neon city highways, tight touge mountain passes, switchbacks, or elevation variety.",
    targetCount: 30,
    franchiseContext: "Map & road layout requests",
  },
  {
    id: "tuning_body_kits",
    index: 10,
    label: "Want more tuning and body kits",
    criteria: "Requests for deeper car customization, widebody kits, aero parts, exhaust swaps, stance tuning, or livery options.",
    targetCount: 26,
    franchiseContext: "Vehicle customization feedback",
  },
  {
    id: "close_to_previous",
    index: 11,
    label: "Feels close to the previous game",
    criteria: "Criticism or observation that the sequel, UI, physics, or loop looks very similar to the previous entry rather than a generational leap.",
    targetCount: 121,
    franchiseContext: "Sequel differentiation critique",
  },
] as const;

export const THEME_BY_ID = new Map(XBOX_THEMES.map((t) => [t.id, t]));
export const THEME_IDS = XBOX_THEMES.map((t) => t.id);

export const THEME_CRITERIA_MAP: Record<string, string> = Object.fromEntries(
  XBOX_THEMES.map((t) => [t.id, `${t.label} — ${t.criteria}`]),
);

export const INTRO_CARD_QUOTE = {
  text: "The first glimpse makes the new dimension feel genuinely different. the game still knows how to make discovery feel exciting.",
  themeId: "new_world_hype",
  themeLabel: "Hyped for a brand-new world",
  source: "Survey" as const,
};

/**
 * Azure Foundry published USD token pricing per 1,000,000 tokens (Nov 2026).
 * - Microsoft-Decision-1.1: $0.042/M GlobalStandard, $0.050/M EU DataZoneStandard; output tokens are FREE ($0).
 * - GPT-6.1 Sol (DataZoneStandard, Sweden Central): $2.40/M input, $12.00/M output.
 */
export const FOUNDRY_PRICING = {
  decisionDataZone: { inputPerMillion: 0.05, outputPerMillion: 0 },
  decisionGlobal: { inputPerMillion: 0.042, outputPerMillion: 0 },
  solDataZone: { inputPerMillion: 2.40, outputPerMillion: 12.00 },
} as const;

/**
 * Artificial Analysis Decision Index v2.1 data shown on Satya Nadella's Ignite 2026 slide
 * ("Artificial Analysis decision index score vs. time per task (ms, log scale)").
 */
export const AA_DECISION_INDEX_V2_1 = [
  { name: "Microsoft Decision 1.1", score: 67.78, ms: 123.25, highlight: "decision-1.1" },
  { name: "Microsoft Decision 1", score: 62.07, ms: 274.25, highlight: "decision-1" },
  { name: "Liquid AI – d1.2-ultra", score: 74.85, ms: 218, highlight: "pareto" },
  { name: "Nace.AI – Drex Max v1.1", score: 72.62, ms: 285, highlight: "peer" },
  { name: "Subquadratic – SubQ Snap 1.2", score: 72.58, ms: 162, highlight: "pareto" },
  { name: "Fastino – GLiDE v1.2", score: 72.52, ms: 256, highlight: "peer" },
  { name: "Base Labs – Mammoth 27B", score: 71.36, ms: 106, highlight: "pareto" },
  { name: "Perplexity – Decider v1.3", score: 70.41, ms: 290, highlight: "peer" },
  { name: "Liquid AI – d1.2", score: 68.69, ms: 150, highlight: "peer" },
  { name: "TypeSafe – Jev 1.14", score: 66.23, ms: 92, highlight: "peer" },
  { name: "Base Labs – Elephant 9B", score: 65.90, ms: 79, highlight: "pareto" },
  { name: "Google – Gemini Decision 1", score: 65.98, ms: 211, highlight: "peer" },
  { name: "Perplexity – Decider Flash v1.3", score: 63.60, ms: 178, highlight: "peer" },
  { name: "Inception – Mercury Decide", score: 62.40, ms: 245, highlight: "peer" },
  { name: "Celeris – 1.1 Decision", score: 61.50, ms: 61, highlight: "pareto" },
  { name: "Nace.AI – Drex 2.0", score: 61.80, ms: 255, highlight: "peer" },
  { name: "OpenAI – GPT-6 Luna (Decisions)", score: 60.25, ms: 206, highlight: "peer" },
  { name: "Cloudflare – Clef", score: 60.10, ms: 355, highlight: "peer" },
  { name: "Cloudflare – Clef-Omni", score: 57.40, ms: 192, highlight: "peer" },
] as const;
