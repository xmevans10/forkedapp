import Constants from 'expo-constants';
import { z } from 'zod';

const publicEnvSchema = z.object({
  supabaseUrl: z.string().url(),
  supabaseAnonKey: z.string().min(1),
  sentryDsn: z.string().optional().default(''),
  posthogKey: z.string().optional().default(''),
  posthogHost: z.string().optional().default('https://us.i.posthog.com'),
  iapProMonthlySku: z.string().optional().default(''),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

function readPublicEnv(key: string): string | undefined {
  const fromProcess = process.env[key];
  if (typeof fromProcess === 'string' && fromProcess.length > 0) {
    return fromProcess;
  }

  const extra = Constants.expoConfig?.extra as Record<string, unknown> | undefined;
  const fromExtra = extra?.[key];
  if (typeof fromExtra === 'string' && fromExtra.length > 0) {
    return fromExtra;
  }

  return undefined;
}

let cached: { ok: true; env: PublicEnv } | { ok: false; error: string } | null = null;

export function getPublicEnv():
  | { ok: true; env: PublicEnv }
  | { ok: false; error: string } {
  if (cached) return cached;

  const parsed = publicEnvSchema.safeParse({
    supabaseUrl: readPublicEnv('EXPO_PUBLIC_SUPABASE_URL'),
    supabaseAnonKey: readPublicEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY'),
    sentryDsn: readPublicEnv('EXPO_PUBLIC_SENTRY_DSN') ?? '',
    posthogKey: readPublicEnv('EXPO_PUBLIC_POSTHOG_KEY') ?? '',
    posthogHost: readPublicEnv('EXPO_PUBLIC_POSTHOG_HOST') ?? 'https://us.i.posthog.com',
    iapProMonthlySku: readPublicEnv('EXPO_PUBLIC_IAP_PRO_MONTHLY') ?? '',
  });

  if (!parsed.success) {
    cached = { ok: false, error: parsed.error.message };
    return cached;
  }

  cached = { ok: true, env: parsed.data };
  return cached;
}
