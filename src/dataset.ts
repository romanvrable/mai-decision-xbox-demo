import { XBOX_THEMES } from "./themes.js";

export type FeedbackSource = "Steam" | "X" | "Survey";

export interface FeedbackItem {
  readonly id: number;
  readonly source: FeedbackSource;
  readonly text: string;
  readonly expectedTheme: string;
}

/**
 * Verbatim quotes captured directly from the Microsoft Ignite 2026 stage video
 * (https://x.com/msdev/status/2123188581267329123), followed by curated templates
 * grounded in Xbox player research across Steam reviews, X replies, and showcase surveys.
 */
const VERBATIM_STAGE_QUOTES: ReadonlyArray<{ source: FeedbackSource; text: string; theme: string }> = [
  {
    source: "Survey",
    text: "The first glimpse makes the new dimension feel genuinely different. the game still knows how to make discovery feel exciting.",
    theme: "new_world_hype",
  },
  {
    source: "X",
    text: "Check out everything that was revealed during the showcase Sept. 2026 the group chat is going feral over that new portal world!",
    theme: "new_world_hype",
  },
  {
    source: "Steam",
    text: "I loved the game, this remake is amazing, besides the fact u need a nasa pc to play it on max graphics, the campaign atmosphere is pure nostalgia.",
    theme: "classic_remake",
  },
  {
    source: "X",
    text: "I love the little gummy bunny!! I hope it can be a pet 🩵🩵 and that it's health is strong 💪",
    theme: "cute_look",
  },
  {
    source: "X",
    text: "Rabbits already got a spring meadow moment this week, now they're basically decorating a whole pastel biome and I adore it.",
    theme: "cute_look",
  },
  {
    source: "Steam",
    text: "ive been playing since the beginning. This was very worth it to me. The remix on controls, guns, and encounters still respects the original.",
    theme: "classic_remake",
  },
  {
    source: "X",
    text: "\"another pointless dimension\" yet its literally the first dimension added since the older world — people forgot how long we waited!",
    theme: "new_world_hype",
  },
  {
    source: "X",
    text: "guys they're adding a new dimension to the game OMG I'm so excited",
    theme: "new_world_hype",
  },
  {
    source: "X",
    text: "FIRST LOOK: the new caves | the showcase – SEPT 2026 via stream — those glowing crystal caverns look wild.",
    theme: "new_caves",
  },
];

const THEME_SEEDS: Record<string, readonly string[]> = {
  open_world: [
    "Nothing beats turning off the HUD at sunset and just cruising coastal highways with friends for two hours straight.",
    "The dynamic golden-hour lighting across the valley makes free-roam driving feel like an interactive postcard.",
    "Spent my entire Saturday just cruising backroads in cockpit view listening to the rain hit the windshield.",
    "Honestly the open world scenery is breathtaking—cherry blossoms drifting across wet asphalt looks Unreal.",
    "Just driving aimlessly from the coastline up into the misty bamboo forests is pure therapy after work.",
    "Every vista in this map makes me stop the car and open Photo Mode, easily the prettiest open world Xbox has shipped.",
    "Cruising with a convoy of six random players along the coastal viaduct at dusk felt magical.",
    "The sense of scale when the fog clears over the valley floor makes slow cruising way more fun than fast-traveling.",
    "Weather transitions from summer thunder into neon night reflections make free roam endlessly chill.",
    "I barely touched the race events on day one because exploring every side road in a stock GT car felt so good.",
    "Rolling down the coast road at 70 mph with the engine echoing off the cliffs is peak open-world vibes.",
    "Biome variety when cruising from rural rice paddies to seaside cliffs keeps free-roam fresh for dozens of hours.",
  ],
  classic_remake: [
    "They nailed the silhouette and musical cues of the original campaign while making every surface look current-gen.",
    "Playing co-op through the remade beach landing gave me the exact chills I had twenty years ago on my CRT TV.",
    "Finally a remake that keeps the iconic weapon sandbox intact instead of chasing modern trends.",
    "Switching between memories of the 2001 classic and seeing these faithfully rebuilt interiors is surreal.",
    "Enemy AI still dances and flanks like the classic game, just wrapped in gorgeous modern lighting and audio.",
    "You can tell the studio respected every sightline and encounter rhythm from the original release.",
    "This is the blueprint for remaking an Xbox legend: modernized controls, zero soul lost.",
    "Hearing the remastered orchestral swell kick in at the exact same canyon bridge made my whole week.",
    "Every marine bark, plasma glow, and covenant corridor feels lovingly faithful to what made us fall in love.",
    "My teenage kid finally gets why I talked about this campaign for two decades—the remake honors every beat.",
  ],
  new_world_hype: [
    "Stepping through a mysterious frame into a completely alien skybox again brings back childhood wonder.",
    "A brand-new dimension changes everything—uncharted terrain, unfamiliar music, and zero wiki spoilers on day one.",
    "The showcase reveal of that floating twilight realm has our entire server planning a launch-night expedition.",
    "First time in years a trailer made exploration feel genuinely unknown and full of secrets again.",
    "Cannot wait to pack torches and potions with zero clue what biomes or mobs wait on the other side.",
    "Seeing brand-new sky physics and strange flora makes the new world feel truly alien, not just a reskinned forest.",
    "Our realm chat went from dormant to 200 messages in ten minutes the second the new dimension title card dropped.",
    "That eerie ambient synth when the player stepped into the new world sold me instantly.",
    "New dimension hype is real—nothing unites the community like everyone exploring a totally unfamiliar world together.",
    "Discovery is the heart of the game and a whole uncharted world is the boldest swing they could take.",
  ],
  cute_look: [
    "The pastel palette and bouncy creature animations give the whole reveal such a warm, wholesome charm.",
    "Those tiny glowing bunnies hopping around campfires might be the cutest mob design they have ever made.",
    "Obsessed with how vibrant, colourful, and storybook-cozy the art style looks in motion.",
    "My daughter gasped at the squishy little companion critters—the colourful look is an instant win for families.",
    "Thank you for leaning into bright, joyful colors instead of making every fantasy game muddy brown and gray.",
    "The round little forest sprites and saturated wildflower meadows look straight out of an illustrated fairytale.",
    "Every screenshot looks adorable enough to be desktop wallpaper, especially the sleepy critters in the tall grass.",
    "Love how expressive the ears and idle animations are on the new pets—charming from top to bottom.",
  ],
  new_caves: [
    "Combining the new release news with deep subterranean cave biomes is exactly what underground builders wanted.",
    "Those echoed bioluminescent caverns from the September showcase make spelunking look genuinely thrilling.",
    "Hyped to see massive flooded caves and underground ruins getting headline treatment alongside the new game buzz.",
    "Digging down into multi-layered crystal caves with new ambient hazards is going to eat my entire weekend.",
    "The showcase cave flythrough with hanging stalactites and subterranean rivers got the biggest cheer in our watch party.",
    "Between the new game announcement and those cavernous underground chambers, explorers are eating well this fall.",
    "Subterranean biomes needed another pass and those eerie echoing caves from the Sept stream look phenomenal.",
    "Spelunking into pitch-black chasms lit only by glowing cave moss looks way more atmospheric now.",
  ],
  depth_rewards: [
    "Pretty world, now please make sure endgame activities drop unique cosmetics and gear worth grinding 100 hours for.",
    "I hope exploring the hardest zones actually rewards mastery instead of handing out participation XP.",
    "Give us deeper skill trees, long-term mastery unlocks, and rare boss trophies we can actually flex.",
    "The sandbox is fun for ten hours, but it needs meaningful progression loops and rare rewards to chase long term.",
    "Please tie rare collectibles and earnable armor sets to tough challenges rather than the store.",
    "Ranked seasonal ladders and prestige milestones need real depth so veterans have a reason to stay after week two.",
    "We need deeper crafting tiers and exclusive endgame blueprints that make risky expeditions feel worth it.",
    "Great foundation—just give completionists meaty progression systems and worthwhile rewards to hunt.",
  ],
  older_world_first: [
    "Happy for new content, though I really hoped the barren End dimension would get its overhaul before adding a fourth realm.",
    "Still waiting on that older outer-islands world to get proper biomes—wish they finished updating it first.",
    "Cool reveal, yet the legacy dimension has been empty purple rock for ten years and deserved attention first.",
    "Honestly thought this showcase was finally going to revamp the older portal dimension before inventing a new one.",
    "Adding another world while the classic endgame dimension still feels half-baked is a bittersweet choice.",
    "We spent years theorizing about an update to the older sky/end world, really wished that came first.",
    "Don't forget the existing dimension that still only has one plant and one structure—hoped it was first in line.",
    "Love new ideas, just wish the neglected legacy dimension got brought up to modern standards beforehand.",
  ],
  curious_how_when: [
    "Wait so what date does the preview drop, and do you need to beat a boss first to light the new portal?",
    "Super intrigued—have they explained how early in survival you can actually travel there and when beta starts?",
    "Does anyone know if this launches day-one on Game Pass PC this holiday or slips to spring 2027?",
    "Curious how you actually craft or find the entrance in an existing save file and when snapshots go live.",
    "Did the showcase mention exact release timing or what materials are required to unlock access to the new zone?",
    "Wondering whether old worlds can generate the portal right away and which month the update rolls out.",
    "How do players actually reach the new realm—ancient city frame, rare key item, or late-game ritual—and when?",
    "Excited, just looking for clarity on the launch window and how progression gates getting in.",
  ],
  smoother_devices: [
    "Please optimize shader compilation—my handheld PC stutters every time a new biome chunk streams in.",
    "Runs great on desktop RTX rigs, but Series S and ROG Ally really need a rock-solid 60fps performance mode.",
    "Hoping they smooth out frame pacing on midrange laptops and Steam Deck before the holiday rush.",
    "Cloud streaming on tablets and older Xbox One hardware needs smoother input latency and fewer frame dips.",
    "Love the game, just asking for better VRAM scaling on 8GB GPUs so more devices can play without hitching.",
    "Frame-time spikes in dense towns make handheld play rough right now—smoother cross-device optimization please!",
    "Would play twice as much if performance on portable devices and lower-spec PCs held a steady frame rate.",
  ],
  city_mountain_roads: [
    "Wide countryside is nice, but we desperately wanted a denser downtown city grid and tight mountain switchbacks.",
    "Please expand the urban expressways and add narrow hairpins up steep mountain passes for proper night runs.",
    "Too much flat farmland—drifters wanted technical touge mountain roads and multi-level city highways.",
    "The small town feels tiny; really hoped for a bustling neon metropolis connected to high-altitude mountain canyons.",
    "Give us tight elevation changes, cliffside mountain touge routes, and longer urban tunnel networks.",
    "Canyon and mountain switchbacks are the best 10% of the map—wish city streets and mountain passes were 50% of it.",
    "More dense city districts and technical alpine roads would make street racing feel ten times more alive.",
  ],
  tuning_body_kits: [
    "Still seeing the exact same generic front splitter from three games ago—we need licensed widebody kits and real aero!",
    "Please add deeper ECU tuning, custom exhaust tips, window stickers, and modern aftermarket body kits.",
    "Car list is huge, yet half the JDM legends still lack proper fenders, hoods, and stance offset sliders.",
    "Customization heads want turbo boost curves, interior gauges, and authentic widebody aero packages.",
    "Why can't we mix bumpers, side skirts, and custom wheel fitment on more cars? Body kit variety needs love.",
    "Give tuners real love in updates: licensed aero kits, deeper suspension geometry, and exhaust note tuning.",
    "Driving physics improved, now match it with deeper visual body kits and performance tuning depth.",
  ],
  close_to_previous: [
    "Fun for sure, though menus, Festival progression, and wheelspins feel 90% identical to the previous game.",
    "Without the title logo in the corner I genuinely thought this clip was a map expansion for the last entry.",
    "Good game in isolation, yet structurally it plays almost identically to the previous installment.",
    "Same dialogue tone, same reward loop, same car models—feels more like version 5.5 than a bold sequel.",
    "Enjoying it on Game Pass, though after five hours the core formula feels very close to the previous game.",
    "Visuals got a nice polish, yet the campaign structure and UI layout barely evolved from the last release.",
    "Solid comfort food, just hard to shake the feeling that we played this exact loop in the previous title.",
    "Expected a bigger generational shake-up after waiting years; right now it feels remarkably close to its predecessor.",
    "Physics tweaks are subtle enough that side-by-side with the previous game most players won't spot huge changes.",
    "It isn't bad at all—it just plays it super safe and stays very close to the previous game's template.",
    "Even the HUD font, accolade popups, and map icons feel lifted straight out of the last installment.",
    "If you loved the last one you'll enjoy more of it, because it feels strikingly close to the previous game.",
  ],
};

const CONTEXT_MODIFIERS: ReadonlyArray<{ suffix: string; source: FeedbackSource }> = [
  { suffix: "", source: "Survey" },
  { suffix: " Watched the Ignite & Sept showcase stream twice already.", source: "X" },
  { suffix: " (22 hrs played on PC Game Pass so far.)", source: "Steam" },
  { suffix: " Posted right after our Friday squad session.", source: "X" },
  { suffix: " — Xbox Insider post-playtest survey response.", source: "Survey" },
  { suffix: " Curious if the devs are reading community threads on this.", source: "Steam" },
  { suffix: " Everyone in my Discord brought up the exact same point.", source: "X" },
  { suffix: " Tested on both Series X and PC this week.", source: "Steam" },
  { suffix: " Overall glad Xbox is investing here, just sharing honest player feedback.", source: "Survey" },
  { suffix: " Clip has 40k views on my timeline for a reason.", source: "X" },
  { suffix: " Day-one player since the Xbox 360 era.", source: "Steam" },
  { suffix: " Hope the research team highlights this for the next patch.", source: "Survey" },
];

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Builds the deterministic 605-item Xbox Research feedback stream:
 * - First 9 items are the verbatim quotes visible in the Ignite 2026 video so early frames match stage quotes.
 * - Remaining 596 items fill the exact 605 theme totals [95, 54, 99, 30, 27, 30, 42, 30, 21, 30, 26, 121]
 *   and are deterministically shuffled so every theme grows smoothly throughout the race.
 */
export function buildXboxFeedbackDataset(): FeedbackItem[] {
  const remainingByTheme = new Map<string, number>(
    XBOX_THEMES.map((t) => [t.id, t.targetCount]),
  );

  const head: Array<{ source: FeedbackSource; text: string; expectedTheme: string }> = [];
  for (const q of VERBATIM_STAGE_QUOTES) {
    const rem = remainingByTheme.get(q.theme) ?? 0;
    if (rem > 0) {
      head.push({ source: q.source, text: q.text, expectedTheme: q.theme });
      remainingByTheme.set(q.theme, rem - 1);
    }
  }

  const pool: Array<{ source: FeedbackSource; text: string; expectedTheme: string }> = [];
  for (const theme of XBOX_THEMES) {
    const count = remainingByTheme.get(theme.id) ?? 0;
    const seeds = THEME_SEEDS[theme.id] ?? [];
    for (let i = 0; i < count; i++) {
      const base = seeds[i % seeds.length]!;
      const mod = CONTEXT_MODIFIERS[Math.floor(i / seeds.length) % CONTEXT_MODIFIERS.length]!;
      const variantTag = i >= seeds.length * CONTEXT_MODIFIERS.length ? ` [#${i + 1}]` : "";
      pool.push({
        source: mod.source,
        text: `${base}${mod.suffix}${variantTag}`.trim(),
        expectedTheme: theme.id,
      });
    }
  }

  const rand = mulberry32(20261117);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = tmp;
  }

  return [...head, ...pool].map((entry, idx) => ({
    id: idx + 1,
    source: entry.source,
    text: entry.text,
    expectedTheme: entry.expectedTheme,
  }));
}

export const XBOX_DATASET_605: readonly FeedbackItem[] = buildXboxFeedbackDataset();
