export type ServingTier = "solo" | "couple" | "family" | "feast";

export interface RecipeImageArchetype {
  id: "plated-hero" | "in-progress-stir" | "ingredient-spread" | "family-style-share" | "minimal-packshot";
  name: string;
  description: string;
  angle: string;
  lighting: string;
  props: string;
  background: string;
  motionCues?: string;
  emphasis?: string;
  avoid?: string;
}

export interface ServingSizePrompt {
  id: ServingTier;
  label: string;
  portionCue: string;
  utensilCue: string;
  tableCue: string;
}

export const RECIPE_IMAGE_ARCHETYPES: RecipeImageArchetype[] = [
  {
    id: "plated-hero",
    name: "Plated Hero",
    description: "Finished dish in a shallow bowl, appetizing close-up.",
    angle: "three-quarter overhead, slight tilt to show depth",
    lighting: "soft natural daylight, gentle highlights on sauce",
    props: "ceramic bowl, linen napkin, single spoon or fork",
    background: "neutral table surface, minimal styling",
    motionCues: "subtle steam if hot",
    avoid: "no sketchbooks, no frames, no pencils, no borders",
  },
  {
    id: "in-progress-stir",
    name: "In-Progress Stir",
    description: "Cooking action shot with visible texture.",
    angle: "slight overhead looking into the pan",
    lighting: "warm stovetop light balanced with soft fill",
    props: "cast iron or stainless skillet, wooden spoon mid-stir",
    background: "stovetop blur, no distracting clutter",
    motionCues: "spoon motion, glossy sauce movement",
    avoid: "no sketchbooks, no frames, no pencils, no borders",
  },
  {
    id: "ingredient-spread",
    name: "Ingredient Spread",
    description: "Organized mise en place showing key ingredients.",
    angle: "top-down flat lay",
    lighting: "soft even light, minimal shadows",
    props: "small bowls for spices, prepped greens, cubed paneer or protein",
    background: "warm wooden board or neutral surface",
    emphasis: "freshness and clarity of ingredients",
    avoid: "no sketchbooks, no frames, no pencils, no borders",
  },
  {
    id: "family-style-share",
    name: "Family-Style Share",
    description: "Large serving bowl with multiple portions visible.",
    angle: "overhead showing communal plating",
    lighting: "soft daylight, inviting and warm",
    props: "large bowl, serving spoon, multiple side plates and utensils",
    background: "casual dining table with subtle linens",
    emphasis: "abundance and shareable portions",
    avoid: "no sketchbooks, no frames, no pencils, no borders",
  },
  {
    id: "minimal-packshot",
    name: "Minimal Packshot",
    description: "Clean hero with no extra props.",
    angle: "straight-on or slight overhead",
    lighting: "soft diffused light, gentle shadow for depth",
    props: "single bowl or plate only",
    background: "plain neutral backdrop, studio-like",
    emphasis: "color contrast and texture of the dish",
    avoid: "no sketchbooks, no frames, no pencils, no borders",
  },
];

export const SERVING_SIZE_PROMPTS: ServingSizePrompt[] = [
  {
    id: "solo",
    label: "Solo (1-2)",
    portionCue: "single modest portion in a small bowl",
    utensilCue: "one spoon or fork",
    tableCue: "single place setting, compact presentation",
  },
  {
    id: "couple",
    label: "Couple (2-3)",
    portionCue: "two portions visible or a medium shared bowl",
    utensilCue: "two utensils nearby",
    tableCue: "two place settings close together",
  },
  {
    id: "family",
    label: "Family (4-6)",
    portionCue: "large bowl with four to six visible portions",
    utensilCue: "serving spoon plus multiple utensils",
    tableCue: "family-style table with side plates",
  },
  {
    id: "feast",
    label: "Feast (7+)",
    portionCue: "extra-large platter with abundant servings",
    utensilCue: "multiple serving utensils and several place settings",
    tableCue: "festive spread with ample space",
  },
];

export const PROHIBITED_TERMS = ["sketch", "frame", "notebook", "drawn", "pencil", "meta"];



