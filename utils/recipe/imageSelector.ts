import {
  PROHIBITED_TERMS,
  RECIPE_IMAGE_ARCHETYPES,
  SERVING_SIZE_PROMPTS,
  RecipeImageArchetype,
  ServingTier,
} from "../../constants/recipeImageArchetypes";

export interface BuildImagePromptArgs {
  archetypeId: RecipeImageArchetype["id"];
  servings?: number;
  dishName: string;
  cuisine?: string;
  courseType?: string;
  mealType?: string;
  style?: string;
  description?: string;
  ingredients?: string[];
  additionalCues?: string[];
}

export interface RecipeImageVariant {
  archetypeId: RecipeImageArchetype["id"];
  prompt: string;
  url?: string;
}

const DRINK_KEYWORDS = [
  "drink",
  "cocktail",
  "mocktail",
  "juice",
  "smoothie",
  "spritzer",
  "sparkler",
  "punch",
  "lemonade",
  "tea",
  "coffee",
  "latte",
  "mojito",
  "cider",
  "soda",
  "seltzer",
  "tonic",
];

function stripProhibitedTerms(value: string): string {
  return PROHIBITED_TERMS.reduce((acc, term) => acc.replace(new RegExp(term, "gi"), ""), value);
}

function cleanField(value?: string): string {
  if (!value) return "";
  return stripProhibitedTerms(value).replace(/\s+/g, " ").trim();
}

function isBeverage(dishName: string, courseType?: string, mealType?: string): boolean {
  const haystack = [dishName, courseType, mealType].filter(Boolean).join(" ").toLowerCase();
  return DRINK_KEYWORDS.some((keyword) => haystack.includes(keyword));
}

export function getServingTier(servings?: number): ServingTier {
  if (!servings || servings <= 0) return "family";
  if (servings <= 1) return "solo";
  if (servings <= 3) return "couple";
  if (servings <= 6) return "family";
  return "feast";
}

export function pickDefaultHero(archetypes: RecipeImageArchetype[] = RECIPE_IMAGE_ARCHETYPES): RecipeImageArchetype {
  return archetypes.find((item) => item.id === "plated-hero") ?? archetypes[0];
}

export function pickSecondary(
  servings: number | undefined,
  archetypes: RecipeImageArchetype[] = RECIPE_IMAGE_ARCHETYPES,
): RecipeImageArchetype[] {
  const map = Object.fromEntries(archetypes.map((item) => [item.id, item]));
  const isFamily = (servings ?? 0) >= 4;
  const options: RecipeImageArchetype[] = [];

  if (map["in-progress-stir"]) options.push(map["in-progress-stir"]);
  if (isFamily && map["family-style-share"]) {
    options.push(map["family-style-share"]);
  } else if (map["ingredient-spread"]) {
    options.push(map["ingredient-spread"]);
  }

  return options;
}

export function buildImagePrompt({
  archetypeId,
  servings,
  dishName,
  cuisine,
  courseType,
  mealType,
  style,
  description,
  ingredients = [],
  additionalCues = [],
}: BuildImagePromptArgs): string {
  const archetype =
    RECIPE_IMAGE_ARCHETYPES.find((item) => item.id === archetypeId) ?? pickDefaultHero(RECIPE_IMAGE_ARCHETYPES);
  const tier = getServingTier(servings);
  const serving = SERVING_SIZE_PROMPTS.find((item) => item.id === tier);

  const sanitizedDish = cleanField(dishName) || "Recipe";
  const sanitizedCuisine = cleanField(cuisine);
  const sanitizedCourse = cleanField(courseType);
  const sanitizedMeal = cleanField(mealType);
  const sanitizedStyle = cleanField(style);
  const sanitizedDescription = description ? cleanField(description).slice(0, 240) : "";

  const ingredientList = ingredients
    .map((item) => cleanField(item))
    .filter(Boolean)
    .join(", ");

  const isDrink = isBeverage(sanitizedDish, sanitizedCourse, sanitizedMeal);

  const avoidList = Array.from(
    new Set(
      [
        archetype.avoid,
        ...PROHIBITED_TERMS,
        "multiple forks",
        "multiple spoons",
        "multiple knives",
        "utensil sets",
        isDrink ? "bowls" : undefined,
        isDrink ? "plates" : undefined,
        isDrink ? "spoons" : undefined,
        isDrink ? "forks" : undefined,
        isDrink ? "family-style plating" : undefined,
        !isDrink ? "cocktail glasses" : undefined,
        !isDrink ? "wine glasses" : undefined,
      ]
        .filter(Boolean)
        .map((item) => cleanField(item)),
    ),
  ).filter(Boolean);

  const extras = [
    "realistic food photography",
    sanitizedStyle ? `style: ${sanitizedStyle}` : undefined,
    ...additionalCues,
  ]
    .filter(Boolean)
    .map((item) => cleanField(item as string))
    .filter(Boolean);

  const lines = [
    `Recipe name: ${sanitizedDish}`,
    sanitizedCourse ? `Course type: ${sanitizedCourse}` : undefined,
    sanitizedMeal ? `Meal type: ${sanitizedMeal}` : undefined,
    sanitizedCuisine ? `Cuisine: ${sanitizedCuisine}` : undefined,
    `Servings: ${servings ?? "unspecified"} (${serving?.label ?? tier})`,
    sanitizedDescription ? `Dish description: ${sanitizedDescription}` : undefined,
    `Composition: ${archetype.description}`,
    `Angle: ${archetype.angle}`,
    `Lighting: ${archetype.lighting}`,
    isDrink
      ? "Props: clear glass (highball or coupe) with visible liquid, optional ice, minimal garnish; no bowls or plates."
      : `Props: ${archetype.props}`,
    `Background: ${archetype.background}`,
    archetype.motionCues ? `Motion: ${archetype.motionCues}` : undefined,
    archetype.emphasis ? `Emphasis: ${archetype.emphasis}` : undefined,
    serving ? `Serving cues: ${serving.portionCue}; ${serving.utensilCue}; ${serving.tableCue}` : undefined,
    "Utensil rule: show at most one fork, one spoon, and one knife; never include multiple pieces or a set of silverware.",
    isDrink
      ? "Beverage depiction: show liquid clarity, condensation, and glass rim; exclude utensils and food plating props."
      : "Food plating: plated or in-bowl as appropriate; avoid glassware presentation.",
    ingredientList ? `Ingredients for depiction: ${ingredientList}` : "Ingredients for depiction: none listed.",
    "Depict only the finished dish using the listed ingredients; do not add unlisted components.",
    extras.length ? `Extras: ${extras.join("; ")}` : undefined,
    avoidList.length ? `Avoid: ${avoidList.join(", ")}` : undefined,
  ].filter(Boolean) as string[];

  return lines.join("\n");
}

export function selectHeroImageUrl(
  recipe: { heroImageUrl?: string; imageUrl?: string; imageVariants?: RecipeImageVariant[] },
): string | undefined {
  if (recipe.heroImageUrl) return recipe.heroImageUrl;
  if (recipe.imageUrl) return recipe.imageUrl;
  const variantWithUrl = recipe.imageVariants?.find((variant) => Boolean(variant.url));
  return variantWithUrl?.url;
}
