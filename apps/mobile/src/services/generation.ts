import { z } from 'zod';

import { RECIPE_GENERATION_PROMPT } from '@/constants/recipePrompts';
import { enqueueJob, pollJobResult } from '@/services/jobs';

const generatedRecipeSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  caption: z.string().optional().nullable(),
  ingredients: z
    .array(
      z.object({
        name: z.string().min(1),
        amount: z.string().min(1),
        unit: z.string().optional().nullable(),
      })
    )
    .default([]),
  steps: z.array(z.string().min(1)).default([]),
  prepTime: z.number().int().nonnegative().default(0),
  cookTime: z.number().int().nonnegative().default(0),
  servings: z.number().int().positive().default(1),
  style: z.string().default('comfort'),
  dietaryTags: z.array(z.string()).default([]),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  imagePrompt: z.string().default(''),
});

export type GeneratedRecipe = z.infer<typeof generatedRecipeSchema>;

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null;
}

function extractTextFromGemini(result: unknown): string {
  if (!isRecord(result)) return '';

  const candidates = result.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return '';

  const first = candidates[0];
  if (!isRecord(first)) return '';

  const content = first.content;
  if (!isRecord(content)) return '';

  const parts = content.parts;
  if (!Array.isArray(parts)) return '';

  const firstTextPart = parts.find((p) => isRecord(p) && typeof p.text === 'string');
  if (!firstTextPart || !isRecord(firstTextPart)) return '';

  return typeof firstTextPart.text === 'string' ? firstTextPart.text : '';
}

function extractJsonFromText(text: string): unknown {
  const cleaned = text
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error('Model did not return JSON');
  }

  const jsonSlice = cleaned.slice(firstBrace, lastBrace + 1);
  return JSON.parse(jsonSlice) as unknown;
}

export async function generateRecipeText(prompt: string): Promise<GeneratedRecipe> {
  const fullPrompt = RECIPE_GENERATION_PROMPT
    .replace('{USER_PROMPT}', prompt)
    .replace('{STYLE}', 'professional')
    .replace('{DIETARY_TAGS}', 'none')
    .replace('{SERVINGS}', '4');

  const jobId = await enqueueJob({
    jobType: 'text',
    prompt: fullPrompt,
    feature: 'recipe_package',
    cost: 1,
  });

  const result = await pollJobResult({ jobId, maxPollMs: 90_000, intervalMs: 1_250 });
  const text = extractTextFromGemini(result);
  const json = extractJsonFromText(text);
  return generatedRecipeSchema.parse(json);
}
