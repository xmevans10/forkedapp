/**
 * Tests for GEMINI model configuration overrides.
 */

const ORIGINAL_ENV = { ...process.env };

describe('GEMINI_MODELS configuration', () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.resetModules();
  });

  test('falls back to default model names when overrides absent', async () => {
    delete process.env.EXPO_PUBLIC_GEMINI_TEXT_MODEL;
    delete process.env.EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_1;
    delete process.env.EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_2;
    delete process.env.EXPO_PUBLIC_GEMINI_IMAGE_MODEL;
    delete process.env.EXPO_PUBLIC_GEMINI_IMAGE_FALLBACK;

    jest.resetModules();
    const { GEMINI_MODELS } = await import('@constants/config');

    expect(GEMINI_MODELS.TEXT_PRIMARY).toBe('gemini-2.0-flash-lite');
    expect(GEMINI_MODELS.TEXT_FALLBACK_1).toBe('gemini-2.5-flash-lite');
    expect(GEMINI_MODELS.TEXT_FALLBACK_2).toBe('gemini-2.0-flash');
    expect(GEMINI_MODELS.IMAGE_PRIMARY).toBe('gemini-2.5-flash-image-preview');
    expect(GEMINI_MODELS.IMAGE_FALLBACK).toBe('gemini-2.0-flash-exp-image-generation');
  });

  test('uses environment overrides when provided', async () => {
    process.env.EXPO_PUBLIC_GEMINI_TEXT_MODEL = 'custom-text';
    process.env.EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_1 = 'custom-text-fallback-1';
    process.env.EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_2 = 'custom-text-fallback-2';
    process.env.EXPO_PUBLIC_GEMINI_IMAGE_MODEL = 'custom-image';
    process.env.EXPO_PUBLIC_GEMINI_IMAGE_FALLBACK = 'custom-image-fallback';

    jest.resetModules();
    const { GEMINI_MODELS } = await import('@constants/config');

    expect(GEMINI_MODELS.TEXT_PRIMARY).toBe('custom-text');
    expect(GEMINI_MODELS.TEXT_FALLBACK_1).toBe('custom-text-fallback-1');
    expect(GEMINI_MODELS.TEXT_FALLBACK_2).toBe('custom-text-fallback-2');
    expect(GEMINI_MODELS.IMAGE_PRIMARY).toBe('custom-image');
    expect(GEMINI_MODELS.IMAGE_FALLBACK).toBe('custom-image-fallback');
  });
});
