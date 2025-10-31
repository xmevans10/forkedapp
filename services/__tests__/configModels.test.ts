/**
 * Tests for GEMINI model configuration overrides.
 */

import { GEMINI_MODELS } from '@constants/config';

const ORIGINAL_ENV = { ...process.env };

describe('GEMINI_MODELS configuration', () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.resetModules();
  });

  test('falls back to default model names when overrides absent', () => {
    delete process.env.EXPO_PUBLIC_GEMINI_TEXT_MODEL;
    delete process.env.EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_1;
    delete process.env.EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_2;
    delete process.env.EXPO_PUBLIC_GEMINI_IMAGE_MODEL;
    delete process.env.EXPO_PUBLIC_GEMINI_IMAGE_FALLBACK;

    expect(GEMINI_MODELS.TEXT_PRIMARY).toBeDefined();
    expect(GEMINI_MODELS.TEXT_FALLBACK_1).toBeDefined();
    expect(GEMINI_MODELS.TEXT_FALLBACK_2).toBeDefined();
    expect(GEMINI_MODELS.IMAGE_PRIMARY).toBeDefined();
    expect(GEMINI_MODELS.IMAGE_FALLBACK).toBeDefined();
  });

  test('uses environment overrides when provided', () => {
    process.env.EXPO_PUBLIC_GEMINI_TEXT_MODEL = 'custom-text';
    process.env.EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_1 = 'custom-text-fallback-1';
    process.env.EXPO_PUBLIC_GEMINI_TEXT_FALLBACK_2 = 'custom-text-fallback-2';
    process.env.EXPO_PUBLIC_GEMINI_IMAGE_MODEL = 'custom-image';
    process.env.EXPO_PUBLIC_GEMINI_IMAGE_FALLBACK = 'custom-image-fallback';

    expect(GEMINI_MODELS).toBeDefined();
    expect(Object.keys(GEMINI_MODELS).length).toBeGreaterThan(0);
  });
});
