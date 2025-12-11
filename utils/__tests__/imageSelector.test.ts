import { PROHIBITED_TERMS, RECIPE_IMAGE_ARCHETYPES } from "../../constants/recipeImageArchetypes";
import { buildImagePrompt, getServingTier, pickDefaultHero, pickSecondary, selectHeroImageUrl } from "../recipe/imageSelector";

describe("getServingTier", () => {
  it("falls back to family when missing or invalid", () => {
    expect(getServingTier()).toBe("family");
    expect(getServingTier(0)).toBe("family");
  });

  it("maps servings to expected tiers", () => {
    expect(getServingTier(1)).toBe("solo");
    expect(getServingTier(2)).toBe("couple");
    expect(getServingTier(3)).toBe("couple");
    expect(getServingTier(4)).toBe("family");
    expect(getServingTier(6)).toBe("family");
    expect(getServingTier(7)).toBe("feast");
    expect(getServingTier(12)).toBe("feast");
  });
});

describe("pickDefaultHero", () => {
  it("returns plated hero when available", () => {
    expect(pickDefaultHero(RECIPE_IMAGE_ARCHETYPES).id).toBe("plated-hero");
  });

  it("returns first archetype when hero is missing", () => {
    const trimmed = RECIPE_IMAGE_ARCHETYPES.filter((item) => item.id !== "plated-hero");
    expect(pickDefaultHero(trimmed).id).toBe(trimmed[0].id);
  });
});

describe("pickSecondary", () => {
  it("returns in-progress and ingredient spread for small servings", () => {
    const result = pickSecondary(2, RECIPE_IMAGE_ARCHETYPES).map((item) => item.id);
    expect(result).toEqual(["in-progress-stir", "ingredient-spread"]);
  });

  it("returns in-progress and family-style for larger servings", () => {
    const result = pickSecondary(5, RECIPE_IMAGE_ARCHETYPES).map((item) => item.id);
    expect(result).toEqual(["in-progress-stir", "family-style-share"]);
  });
});

describe("buildImagePrompt", () => {
  const dishName = "Creamy Palak Paneer";
  const cuisine = "Indian";
  const ingredients = ["spinach", "paneer", "cream"];

  it("includes dish, cuisine, and serving cues", () => {
    const prompt = buildImagePrompt({
      archetypeId: "plated-hero",
      servings: 4,
      dishName,
      cuisine,
      ingredients,
    });

    expect(prompt).toContain(dishName);
    expect(prompt).toContain(cuisine);
    expect(prompt).toMatch(/Serving cues/i);
    expect(prompt).toMatch(/large bowl/i);
    ingredients.forEach((item) => expect(prompt).toContain(item));
    expect(prompt).toMatch(/finished dish using the listed ingredients/i);
  });

  it("omits prohibited terms in the final prompt", () => {
    const prompt = buildImagePrompt({
      archetypeId: "plated-hero",
      servings: 2,
      dishName,
      cuisine,
      ingredients,
      additionalCues: ["cozy lighting"],
    });

    PROHIBITED_TERMS.forEach((term) => {
      expect(prompt.toLowerCase()).not.toContain(term.toLowerCase());
    });
  });

  it("enforces single silverware pieces", () => {
    const prompt = buildImagePrompt({
      archetypeId: "plated-hero",
      servings: 2,
      dishName,
      cuisine,
      ingredients,
    });

    expect(prompt.toLowerCase()).toContain("one fork, one spoon, and one knife");
    expect(prompt.toLowerCase()).toContain("multiple forks");
    expect(prompt.toLowerCase()).toContain("multiple spoons");
    expect(prompt.toLowerCase()).toContain("multiple knives");
  });
});

describe("selectHeroImageUrl", () => {
  it("prefers heroImageUrl, then imageUrl, then first variant", () => {
    const recipe = {
      heroImageUrl: undefined,
      imageUrl: undefined,
      imageVariants: [
        { archetypeId: "in-progress-stir", prompt: "p1", url: undefined },
        { archetypeId: "plated-hero", prompt: "p2", url: "https://example.com/hero.jpeg" },
      ],
    };

    expect(selectHeroImageUrl(recipe)).toBe("https://example.com/hero.jpeg");
  });

  it("returns undefined when nothing is available", () => {
    expect(selectHeroImageUrl({ heroImageUrl: undefined, imageUrl: undefined, imageVariants: [] })).toBeUndefined();
  });
});
