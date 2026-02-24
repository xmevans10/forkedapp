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
  additionalCues?: string[];
}

export interface RecipeImageVariant {
  archetypeId: RecipeImageArchetype["id"];
  prompt: string;
  url?: string;
}

function stripProhibitedTerms(value: string): string {
  return PROHIBITED_TERMS.reduce((acc, term) => acc.replace(new RegExp(term, "gi"), ""), value);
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
  additionalCues = [],
}: BuildImagePromptArgs): string {
  const archetype =
    RECIPE_IMAGE_ARCHETYPES.find((item) => item.id === archetypeId) ?? pickDefaultHero(RECIPE_IMAGE_ARCHETYPES);
  const tier = getServingTier(servings);
  const serving = SERVING_SIZE_PROMPTS.find((item) => item.id === tier);

  const segments = [
    archetype.description,
    `Angle: ${archetype.angle}`,
    `Lighting: ${archetype.lighting}`,
    `Props: ${archetype.props}`,
    `Background: ${archetype.background}`,
    archetype.motionCues ? `Motion: ${archetype.motionCues}` : undefined,
    archetype.emphasis ? `Emphasis: ${archetype.emphasis}` : undefined,
    serving ? `Serving cues: ${serving.portionCue}; ${serving.utensilCue}; ${serving.tableCue}` : undefined,
    `Dish: ${dishName}`,
    cuisine ? `Cuisine: ${cuisine}` : undefined,
    additionalCues.length ? `Extras: ${additionalCues.join("; ")}` : undefined,
    `Avoid: ${PROHIBITED_TERMS.join(", ")}`,
  ].filter(Boolean) as string[];

  return stripProhibitedTerms(segments.join(". ")).trim();
}

export function selectHeroImageUrl(
  recipe: { heroImageUrl?: string; imageUrl?: string; imageVariants?: RecipeImageVariant[] },
): string | undefined {
  if (recipe.heroImageUrl) return recipe.heroImageUrl;
  if (recipe.imageUrl) return recipe.imageUrl;
  const variantWithUrl = recipe.imageVariants?.find((variant) => Boolean(variant.url));
  return variantWithUrl?.url;
}
