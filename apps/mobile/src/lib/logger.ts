type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const SENSITIVE_KEYS = new Set([
  'access_token',
  'refresh_token',
  'id_token',
  'authorization',
  'apikey',
  'api_key',
  'password',
  'secret',
  'service_role',
  'service_role_key',
  'supabase_service_role_key',
]);

function redact(value: unknown, depth: number = 0): unknown {
  if (depth > 6) return '[redacted:depth]';
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    if (value.startsWith('Bearer ')) return 'Bearer [redacted]';
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((v) => redact(v, depth + 1));
  }

  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (SENSITIVE_KEYS.has(k.toLowerCase())) {
        out[k] = '[redacted]';
      } else {
        out[k] = redact(v, depth + 1);
      }
    }
    return out;
  }

  return value;
}

function write(level: LogLevel, message: string, meta?: Record<string, unknown>) {
  if (!__DEV__ && (level === 'debug' || level === 'info')) return;
  const payload = meta ? redact(meta) : undefined;
  console[level](`[${level}] ${message}`, payload ?? '');
}

export const log = {
  debug: (message: string, meta?: Record<string, unknown>) => write('debug', message, meta),
  info: (message: string, meta?: Record<string, unknown>) => write('info', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => write('warn', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => write('error', message, meta),
};
