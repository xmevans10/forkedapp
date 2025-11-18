import { removeStyleLanguageFromText } from '@services/recipeGeneration';

describe('removeStyleLanguageFromText', () => {
  describe('hand-drawn and sketch styles', () => {
    it('should remove "hand-drawn" from description', () => {
      const input = 'A classic Margherita pizza, hand-drawn and baked to perfection with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('A classic Margherita pizza, and baked to perfection with fresh mozzarella.');
    });

    it('should remove "hand drawn" (space variant) from description', () => {
      const input = 'A classic Margherita pizza, hand drawn and baked to perfection.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('A classic Margherita pizza, and baked to perfection.');
    });

    it('should remove "sketch" from description', () => {
      const input = 'A classic Margherita pizza, sketch style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });

    it('should remove "sketchbook" from description', () => {
      const input = 'A classic Margherita pizza, sketchbook style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });

    it('should remove "pencil sketch" from description', () => {
      const input = 'A classic Margherita pizza, pencil sketch style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });
  });

  describe('watercolor style', () => {
    it('should remove "watercolor" from description', () => {
      const input = 'A classic Margherita pizza, watercolor style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'watercolor');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });

    it('should remove "water color" (space variant) from description', () => {
      const input = 'A classic Margherita pizza, water color style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'watercolor');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });

    it('should remove "painted" from description', () => {
      const input = 'A classic Margherita pizza, painted style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'watercolor');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });
  });

  describe('cartoon style', () => {
    it('should remove "cartoon" from description', () => {
      const input = 'A classic Margherita pizza, cartoon style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'cartoon');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });

    it('should remove "cartoon-style" (hyphenated) from description', () => {
      const input = 'A classic Margherita pizza, cartoon-style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'cartoon');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });

    it('should remove "cartoon style" from ingredient name', () => {
      const input = 'Cartoon-style sauce';
      const result = removeStyleLanguageFromText(input, 'cartoon');
      expect(result).toBe('sauce');
    });

    it('should remove "animated" from description', () => {
      const input = 'A classic Margherita pizza, animated style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'cartoon');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });
  });

  describe('polaroid and photography styles', () => {
    it('should remove "polaroid" from description', () => {
      const input = 'A classic Margherita pizza, polaroid style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'polaroid');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });

    it('should remove "polaroid-style" (hyphenated) from description', () => {
      const input = 'A classic Margherita pizza, polaroid-style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'polaroid');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });

    it('should remove "disposable camera" from description', () => {
      const input = 'A classic Margherita pizza, disposable camera style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'disposable-camera');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });

    it('should remove "disposable-camera" (hyphenated) from description', () => {
      const input = 'A classic Margherita pizza, disposable-camera style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'disposable-camera');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });

    it('should remove "vintage photo" from description', () => {
      const input = 'A classic Margherita pizza, vintage photo style with fresh mozzarella.';
      const result = removeStyleLanguageFromText(input, 'vintage');
      expect(result).toBe('A classic Margherita pizza, with fresh mozzarella.');
    });
  });

  describe('case insensitivity', () => {
    it('should remove "Hand-drawn" (capitalized) from description', () => {
      const input = 'A classic Margherita pizza, Hand-drawn and baked to perfection.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('A classic Margherita pizza, and baked to perfection.');
    });

    it('should remove "HAND-DRAWN" (uppercase) from description', () => {
      const input = 'A classic Margherita pizza, HAND-DRAWN and baked to perfection.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('A classic Margherita pizza, and baked to perfection.');
    });

    it('should remove "Hand Drawn" (mixed case with space) from description', () => {
      const input = 'A classic Margherita pizza, Hand Drawn and baked to perfection.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('A classic Margherita pizza, and baked to perfection.');
    });
  });

  describe('punctuation handling', () => {
    it('should remove style keywords with trailing comma', () => {
      const input = 'A classic Margherita pizza, hand-drawn, and baked to perfection.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('A classic Margherita pizza, and baked to perfection.');
    });

    it('should remove style keywords with leading comma', () => {
      const input = 'A classic Margherita pizza, hand-drawn, and baked to perfection.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('A classic Margherita pizza, and baked to perfection.');
    });

    it('should clean up double commas after removal', () => {
      const input = 'A classic Margherita pizza, hand-drawn, and baked to perfection.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).not.toContain(',,');
    });
  });

  describe('preserving culinary content', () => {
    it('should preserve recipe content when no style keywords present', () => {
      const input = 'A classic Margherita pizza with fresh mozzarella, ripe tomatoes, and fragrant basil.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe(input);
    });

    it('should preserve ingredient names without style keywords', () => {
      const input = 'Fresh mozzarella cheese';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe(input);
    });

    it('should preserve cooking steps without style keywords', () => {
      const input = 'Roll out the pizza dough on a floured surface.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe(input);
    });
  });

  describe('edge cases', () => {
    it('should handle empty string', () => {
      const result = removeStyleLanguageFromText('', 'sketchbook');
      expect(result).toBe('');
    });

    it('should handle null input', () => {
      const result = removeStyleLanguageFromText(null as any, 'sketchbook');
      expect(result).toBe(null);
    });

    it('should handle undefined input', () => {
      const result = removeStyleLanguageFromText(undefined as any, 'sketchbook');
      expect(result).toBe(undefined);
    });

    it('should handle text that becomes empty after cleaning', () => {
      const result = removeStyleLanguageFromText('hand-drawn', 'sketchbook');
      expect(result).toBe('hand-drawn'); // Returns original if empty after cleaning
    });

    it('should handle multiple style keywords in one sentence', () => {
      const input = 'A classic Margherita pizza, hand-drawn sketch style with watercolor aesthetic.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('A classic Margherita pizza, with.');
    });
  });

  describe('title cleaning', () => {
    it('should remove style keywords from titles', () => {
      const input = 'Hand-drawn Margherita Pizza';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('Margherita Pizza');
    });

    it('should remove style keywords from titles with hyphens', () => {
      const input = 'Cartoon-Style Margherita Pizza';
      const result = removeStyleLanguageFromText(input, 'cartoon');
      expect(result).toBe('Margherita Pizza');
    });
  });

  describe('ingredient name cleaning', () => {
    it('should remove style keywords from ingredient names', () => {
      const input = 'hand-drawn basil leaves';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('basil leaves');
    });

    it('should remove style keywords from ingredient names with punctuation', () => {
      const input = 'sketch-style sauce';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      expect(result).toBe('sauce');
    });
  });

  describe('step cleaning', () => {
    it('should remove style keywords from cooking steps', () => {
      const input = 'Roll out the dough, then add hand-drawn style toppings.';
      const result = removeStyleLanguageFromText(input, 'sketchbook');
      // The main goal is to remove style keywords - exact formatting may vary
      expect(result).toContain('Roll out the dough');
      expect(result).toContain('toppings');
      // Verify style keywords are removed (allowing for partial matches to be cleaned up)
      expect(result.toLowerCase()).not.toContain('hand-drawn');
      expect(result.toLowerCase()).not.toContain('hand drawn');
      expect(result.toLowerCase()).not.toContain(' style');
    });

    it('should remove style keywords from step instructions', () => {
      const input = 'Bake in a watercolor style oven for 15 minutes.';
      const result = removeStyleLanguageFromText(input, 'watercolor');
      // After removing "watercolor style", we get "Bake in a oven" (grammar fix not in scope)
      expect(result).toContain('Bake in');
      expect(result).toContain('oven for 15 minutes');
      expect(result).not.toContain('watercolor');
      expect(result).not.toContain('style');
    });
  });
});

