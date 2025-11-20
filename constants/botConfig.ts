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
  style?: string;
}

/**
 * Bot user IDs - These will be set via environment variables or database
 * Format: BOT_USER_ID_{NAME}
 */
export const BOT_IDS = {
  FORKED: process.env.BOT_USER_ID || 'facbfa0d-60b0-43c2-8fb2-28d8192f5670',
  MARCO: process.env.BOT_USER_ID_MARCO || 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  SOFIA: process.env.BOT_USER_ID_SOFIA || 'b2c3d4e5-f6a7-8901-bcde-f23456789012',
  CARLOS: process.env.BOT_USER_ID_CARLOS || 'c3d4e5f6-a7b8-9012-cdef-345678901234',
  EMMA: process.env.BOT_USER_ID_EMMA || 'd4e5f6a7-b8c9-0123-def0-456789012345',
  JAMES: process.env.BOT_USER_ID_JAMES || 'e5f6a7b8-c9d0-1234-ef01-567890123456',
};

/**
 * Italian Cuisine Prompts - Marco Rossi
 */
export const ITALIAN_BOT_PROMPTS = [
  "hearty Tuscan bean soup with kale",
  "creamy mushroom risotto with truffle oil",
  "classic spaghetti carbonara with guanciale",
  "rustic focaccia with rosemary and sea salt",
  "eggplant parmigiana with fresh basil",
  "slow-cooked osso buco with gremolata",
  "homemade gnocchi with sage butter sauce",
  "neapolitan pizza margherita",
  "seafood linguine with white wine sauce",
  "veal saltimbocca with prosciutto",
  "tiramisu with espresso soaked ladyfingers",
  "caprese salad with buffalo mozzarella",
  "roman-style artichokes with mint",
  "sicilian caponata with pine nuts",
  "braised beef ragu with pappardelle",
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
  "spicy sichuan mapo tofu",
  "vietnamese pho with beef brisket",
  "thai green curry with bamboo shoots",
  "japanese ramen with chashu pork",
  "korean bibimbap with gochujang sauce",
  "dim sum style shrimp dumplings",
  "crispy peking duck pancakes",
  "malaysian laksa noodle soup",
  "indonesian nasi goreng with satay",
  "taiwanese beef noodle soup",
  "shanghai soup dumplings (xiao long bao)",
  "filipino chicken adobo with garlic rice",
  "thai pad see ew with chinese broccoli",
  "japanese tempura udon",
  "chinese kung pao chicken with peanuts",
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
  "tacos al pastor with pineapple",
  "chicken enchiladas with mole sauce",
  "peruvian ceviche with sweet potato",
  "venezuelan arepas with cheese",
  "cuban ropa vieja with black beans",
  "argentine chimichurri steak",
  "mexican street corn (elote)",
  "brazilian feijoada stew",
  "colombian ajiaco soup",
  "chiles rellenos with tomato sauce",
  "empanadas with beef and olives",
  "pozole rojo with radishes",
  "huevos rancheros with salsa",
  "carne asada fries with guacamole",
  "tres leches cake with strawberries",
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
  "greek lemon chicken potatoes",
  "spanakopita spinach pie",
  "falafel wrap with tahini sauce",
  "grilled lamb chops with mint jelly",
  "shakshuka with feta cheese",
  "tabbouleh salad with bulgur",
  "hummus and pita platter with veggies",
  "moussaka eggplant casserole",
  "paella valenciana with seafood",
  "stuffed grape leaves (dolmas)",
  "tzatziki sauce with cucumber",
  "baklava dessert with honey",
  "mediterranean quinoa bowl with chickpeas",
  "roasted red pepper dip (muhammara)",
  "grilled octopus with olive oil and lemon",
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
  "slow-smoked brisket with bbq sauce",
  "pulled pork sandwiches with coleslaw",
  "kansas city style ribs",
  "texas bbq beef ribs",
  "grilled cedar plank salmon",
  "smoked chicken wings with dry rub",
  "burnt ends with caramelized onions",
  "grilled vegetable skewers with balsamic",
  "beer can chicken on the grill",
  "grilled corn on the cob with butter",
  "smoked mac and cheese with bacon",
  "carolina style bbq sauce with pork",
  "grilled peaches with vanilla ice cream",
  "smoked turkey breast with herbs",
  "jalapeno poppers with cream cheese",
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
  "classic cheeseburger with fries",
  "creamy tomato basil soup",
  "grilled cheese sandwich with sourdough",
  "roasted chicken with root vegetables",
  "beef stew with dumplings",
  "fish and chips with tartar sauce",
  "shepherd's pie with mashed potatoes",
  "chicken pot pie with flaky crust",
  "cobb salad with blue cheese",
  "club sandwich with turkey and bacon",
  "eggs benedict with hollandaise",
  "fluffy pancakes with maple syrup",
  "chocolate chip cookies with milk",
  "apple pie a la mode",
  "macaroni and cheese with breadcrumbs",
  "caesar salad with croutons",
  "spaghetti bolognese with parmesan",
  "chicken noodle soup",
  "beef tacos with salsa",
  "vegetable stir fry with tofu",
  "margherita pizza with basil",
  "grilled salmon with asparagus",
  "mushroom risotto with parmesan",
  "beef burger with caramelized onions"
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
const BOT_CONFIGS: BotConfig[] = [];

if (BOT_IDS.FORKED) {
  BOT_CONFIGS.push({
    id: BOT_IDS.FORKED,
    username: 'forkedbot',
    displayName: 'Forked Bot',
    bio: 'Your AI sous-chef sharing creative recipes from around the world 🤖',
    niche: 'general',
    prompts: FORKED_BOT_PROMPTS,
    dietaryOptions: FORKED_DIETARY_OPTIONS,
    style: 'professional',
  });
}

if (BOT_IDS.MARCO) {
  BOT_CONFIGS.push({
    id: BOT_IDS.MARCO,
    username: 'marcorossi_italian',
    displayName: 'Marco Rossi',
    bio: "Passionate Italian chef sharing authentic recipes from Nonna's kitchen 🇮🇹",
    niche: 'italian',
    prompts: ITALIAN_BOT_PROMPTS,
    dietaryOptions: ITALIAN_DIETARY_OPTIONS,
    style: 'professional',
  });
}

if (BOT_IDS.SOFIA) {
  BOT_CONFIGS.push({
    id: BOT_IDS.SOFIA,
    username: 'sofia_chen_chef',
    displayName: 'Sofia Chen',
    bio: 'Chef blending traditional Asian flavors with modern techniques 🥢',
    niche: 'asian-fusion',
    prompts: ASIAN_BOT_PROMPTS,
    dietaryOptions: ASIAN_DIETARY_OPTIONS,
    style: 'cartoon',
  });
}

if (BOT_IDS.CARLOS) {
  BOT_CONFIGS.push({
    id: BOT_IDS.CARLOS,
    username: 'carlos_mendez_cooks',
    displayName: 'Carlos Mendez',
    bio: 'Bringing vibrant Latin American flavors to your kitchen 🌮',
    niche: 'latin-american',
    prompts: LATIN_BOT_PROMPTS,
    dietaryOptions: LATIN_DIETARY_OPTIONS,
    style: 'disposable-camera',
  });
}

if (BOT_IDS.EMMA) {
  BOT_CONFIGS.push({
    id: BOT_IDS.EMMA,
    username: 'emma_thompson_food',
    displayName: 'Emma Thompson',
    bio: 'Mediterranean diet enthusiast sharing healthy, flavorful recipes 🥗',
    niche: 'mediterranean',
    prompts: MEDITERRANEAN_BOT_PROMPTS,
    dietaryOptions: MEDITERRANEAN_DIETARY_OPTIONS,
    style: 'professional',
  });
}

if (BOT_IDS.JAMES) {
  BOT_CONFIGS.push({
    id: BOT_IDS.JAMES,
    username: 'james_mitchell_bbq',
    displayName: 'James Mitchell',
    bio: 'Smoke master sharing the best BBQ and grilling techniques 🔥',
    niche: 'bbq',
    prompts: BBQ_BOT_PROMPTS,
    dietaryOptions: BBQ_DIETARY_OPTIONS,
    style: 'sketchbook',
  });
}

export function getBotConfig(botId: string): BotConfig | null {
  return BOT_CONFIGS.find(config => config.id === botId) || null;
}

/**
 * Get bot config by niche
 */
export function getBotConfigByNiche(niche: string): BotConfig | null {
  const normalized = niche.toLowerCase();
  const nicheMap: Record<string, string> = {
    italian: 'italian',
    'asian-fusion': 'asian-fusion',
    asian: 'asian-fusion',
    'latin-american': 'latin-american',
    latin: 'latin-american',
    mediterranean: 'mediterranean',
    bbq: 'bbq',
    grilling: 'bbq',
    general: 'general',
  };

  const targetNiche = nicheMap[normalized] || normalized;
  return BOT_CONFIGS.find(config => config.niche === targetNiche) || null;
}

