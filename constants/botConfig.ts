/**
 * Bot Configuration
 * Configuration for all recipe bots including their IDs, niches, and cuisine-specific prompts
 */

export interface BotConfig {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  niche: string;
  prompts: string[];
  dietaryOptions: string[][];
}

/**
 * Bot user IDs - These will be set via environment variables or database
 * Format: BOT_USER_ID_{NAME}
 */
export const BOT_IDS = {
  FORKED: process.env.BOT_USER_ID || 'facbfa0d-60b0-43c2-8fb2-28d8192f5670',
  MARCO: process.env.BOT_USER_ID_MARCO || '',
  SOFIA: process.env.BOT_USER_ID_SOFIA || '',
  CARLOS: process.env.BOT_USER_ID_CARLOS || '',
  EMMA: process.env.BOT_USER_ID_EMMA || '',
  JAMES: process.env.BOT_USER_ID_JAMES || '',
};

/**
 * Italian Cuisine Prompts - Marco Rossi
 */
export const ITALIAN_BOT_PROMPTS = [
  "yummy Italian dinner",
  "tasty Italian meal",
  "delicious Italian dish",
  "yummy Italian food",
  "tasty Italian pasta",
  "delicious Italian recipe",
  "yummy Italian meal",
  "tasty Italian dinner",
  "delicious Italian food",
  "yummy Italian dish",
  "tasty Italian recipe",
  "delicious Italian pasta",
  "yummy Italian cooking",
  "tasty Italian cuisine",
  "delicious Italian meal",
];

export const ITALIAN_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
];

/**
 * Asian Fusion Prompts - Sofia Chen
 */
export const ASIAN_BOT_PROMPTS = [
  "yummy Asian dinner",
  "tasty Asian meal",
  "delicious Asian dish",
  "yummy Asian food",
  "tasty Asian stir-fry",
  "delicious Asian recipe",
  "yummy Asian meal",
  "tasty Asian dinner",
  "delicious Asian food",
  "yummy Asian dish",
  "tasty Asian recipe",
  "delicious Asian cooking",
  "yummy Asian cuisine",
  "tasty Asian fusion",
  "delicious Asian meal",
];

export const ASIAN_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
];

/**
 * Latin American Prompts - Carlos Mendez
 */
export const LATIN_BOT_PROMPTS = [
  "yummy Latin dinner",
  "tasty Latin meal",
  "delicious Latin dish",
  "yummy Latin food",
  "tasty Latin recipe",
  "delicious Latin cooking",
  "yummy Latin meal",
  "tasty Latin dinner",
  "delicious Latin food",
  "yummy Latin dish",
  "tasty Latin cuisine",
  "delicious Latin recipe",
  "yummy Latin American dinner",
  "tasty Latin American meal",
  "delicious Latin American dish",
];

export const LATIN_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
];

/**
 * Mediterranean Prompts - Emma Thompson
 */
export const MEDITERRANEAN_BOT_PROMPTS = [
  "yummy Mediterranean dinner",
  "tasty Mediterranean meal",
  "delicious Mediterranean dish",
  "yummy Mediterranean food",
  "tasty Mediterranean recipe",
  "delicious Mediterranean cooking",
  "yummy Mediterranean meal",
  "tasty Mediterranean dinner",
  "delicious Mediterranean food",
  "yummy Mediterranean dish",
  "tasty Mediterranean cuisine",
  "delicious Mediterranean recipe",
  "yummy healthy Mediterranean dinner",
  "tasty fresh Mediterranean meal",
  "delicious Mediterranean dish",
];

export const MEDITERRANEAN_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
];

/**
 * BBQ & Grilling Prompts - James Mitchell
 */
export const BBQ_BOT_PROMPTS = [
  "yummy BBQ dinner",
  "tasty grilled meal",
  "delicious BBQ dish",
  "yummy BBQ food",
  "tasty grilled dinner",
  "delicious BBQ recipe",
  "yummy grilled meal",
  "tasty BBQ dinner",
  "delicious grilled food",
  "yummy BBQ dish",
  "tasty grilled recipe",
  "delicious BBQ cooking",
  "yummy smoky BBQ dinner",
  "tasty grilled meal",
  "delicious BBQ dish",
];

export const BBQ_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
];

/**
 * General prompts for Forked Bot (original bot)
 */
export const FORKED_BOT_PROMPTS = [
  "yummy dinner",
  "tasty meal",
  "delicious dish",
  "yummy food",
  "tasty dinner",
  "delicious meal",
  "yummy dish",
  "tasty food",
  "delicious dinner",
  "yummy meal",
  "tasty dish",
  "delicious food",
  "yummy recipe",
  "tasty recipe",
  "delicious recipe",
];

export const FORKED_DIETARY_OPTIONS = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
];

/**
 * Bot configurations mapped by bot ID
 */
export function getBotConfig(botId: string): BotConfig | null {
  // This will be populated after bots are created in the database
  // For now, we'll match by ID or use environment variables
  if (botId === BOT_IDS.FORKED) {
    return {
      id: BOT_IDS.FORKED,
      username: 'forkedbot',
      displayName: 'Forked Bot',
      bio: 'Your AI sous-chef sharing creative recipes from around the world 🤖',
      niche: 'general',
      prompts: FORKED_BOT_PROMPTS,
      dietaryOptions: FORKED_DIETARY_OPTIONS,
    };
  }
  
  // These will be populated from database or environment after migration
  // For now, return null and let the edge function handle it
  return null;
}

/**
 * Get bot config by niche
 */
export function getBotConfigByNiche(niche: string): BotConfig | null {
  switch (niche.toLowerCase()) {
    case 'italian':
      return {
        id: BOT_IDS.MARCO,
        username: 'marcorossi_italian',
        displayName: 'Marco Rossi',
        bio: "Passionate Italian chef sharing authentic recipes from Nonna's kitchen 🇮🇹",
        niche: 'italian',
        prompts: ITALIAN_BOT_PROMPTS,
        dietaryOptions: ITALIAN_DIETARY_OPTIONS,
      };
    case 'asian':
    case 'asian-fusion':
      return {
        id: BOT_IDS.SOFIA,
        username: 'sofia_chen_chef',
        displayName: 'Sofia Chen',
        bio: 'Chef blending traditional Asian flavors with modern techniques 🥢',
        niche: 'asian-fusion',
        prompts: ASIAN_BOT_PROMPTS,
        dietaryOptions: ASIAN_DIETARY_OPTIONS,
      };
    case 'latin':
    case 'latin-american':
      return {
        id: BOT_IDS.CARLOS,
        username: 'carlos_mendez_cooks',
        displayName: 'Carlos Mendez',
        bio: 'Bringing vibrant Latin American flavors to your kitchen 🌮',
        niche: 'latin-american',
        prompts: LATIN_BOT_PROMPTS,
        dietaryOptions: LATIN_DIETARY_OPTIONS,
      };
    case 'mediterranean':
      return {
        id: BOT_IDS.EMMA,
        username: 'emma_thompson_food',
        displayName: 'Emma Thompson',
        bio: 'Mediterranean diet enthusiast sharing healthy, flavorful recipes 🥗',
        niche: 'mediterranean',
        prompts: MEDITERRANEAN_BOT_PROMPTS,
        dietaryOptions: MEDITERRANEAN_DIETARY_OPTIONS,
      };
    case 'bbq':
    case 'grilling':
      return {
        id: BOT_IDS.JAMES,
        username: 'james_mitchell_bbq',
        displayName: 'James Mitchell',
        bio: 'Smoke master sharing the best BBQ and grilling techniques 🔥',
        niche: 'bbq',
        prompts: BBQ_BOT_PROMPTS,
        dietaryOptions: BBQ_DIETARY_OPTIONS,
      };
    default:
      return null;
  }
}


