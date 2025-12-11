import { sanitizeJsonControlCharacters } from '@services/recipeGeneration';

describe('sanitizeJsonControlCharacters', () => {
  it('escapes newline characters that appear inside JSON strings', () => {
    const input = '{"title":"Hello\nWorld"}';
    const { sanitizedText, replacedCharacters } = sanitizeJsonControlCharacters(input);

    expect(replacedCharacters).toBe(1);
    expect(sanitizedText).toBe('{"title":"Hello\\nWorld"}');
    expect(JSON.parse(sanitizedText).title).toBe('Hello\nWorld');
  });

  it('replaces null bytes inside strings with escaped unicode sequences', () => {
    const input = '{"title":"Tasty\u0000Soup"}';
    const { sanitizedText, replacedCharacters } = sanitizeJsonControlCharacters(input);

    expect(replacedCharacters).toBe(1);
    expect(sanitizedText).toBe('{"title":"Tasty\\u0000Soup"}');
    expect(JSON.parse(sanitizedText).title).toBe('Tasty\u0000Soup');
  });

  it('leaves whitespace outside of strings unchanged', () => {
    const input = '{\n  "title": "Hi"\n}';
    const { sanitizedText, replacedCharacters } = sanitizeJsonControlCharacters(input);

    expect(replacedCharacters).toBe(0);
    expect(sanitizedText).toBe(input);
  });
});
