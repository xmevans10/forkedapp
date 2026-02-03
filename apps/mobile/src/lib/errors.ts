export type AppErrorCode =
  | 'quota-exceeded'
  | 'rate-limited'
  | 'billing-delinquent'
  | 'permission-denied'
  | 'invalid-input'
  | 'service-unavailable'
  | 'unknown';

export class AppError extends Error {
  code: AppErrorCode;
  status?: number;
  retryAfterSeconds?: number;

  constructor(message: string, code: AppErrorCode, options?: { status?: number; retryAfterSeconds?: number }) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = options?.status;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null;
}

function getProp(obj: unknown, key: string): unknown {
  if (!isRecord(obj)) return undefined;
  return obj[key];
}

function parseFunctionErrorBody(error: unknown): { reason?: string; message?: string; status?: number } {
  const context = getProp(error, 'context');
  const response = getProp(context, 'response');
  const responseBody =
    getProp(response, 'data') ?? getProp(context, 'data') ?? getProp(error, 'data') ?? getProp(error, 'body');

  let parsed: unknown = responseBody;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed) as unknown;
    } catch {
      parsed = undefined;
    }
  }

  if (!isRecord(parsed)) return {};

  const reasonValue = parsed.error ?? parsed.reason;
  const messageValue = parsed.message;
  const statusValue = parsed.status;

  return {
    reason: typeof reasonValue === 'string' ? reasonValue : undefined,
    message: typeof messageValue === 'string' ? messageValue : undefined,
    status: typeof statusValue === 'number' ? statusValue : undefined,
  };
}

function mapReasonToCode(reason?: string): AppErrorCode {
  if (!reason) return 'unknown';
  const r = reason.toLowerCase();
  switch (r) {
    case 'quota_exceeded':
    case 'quota-exceeded':
      return 'quota-exceeded';
    case 'rate_limited':
    case 'rate-limited':
      return 'rate-limited';
    case 'billing_delinquent':
    case 'billing-delinquent':
      return 'billing-delinquent';
    case 'user_banned':
    case 'user-banned':
    case 'unauthorized':
    case 'forbidden':
      return 'permission-denied';
    case 'invalid_input':
    case 'invalid-input':
      return 'invalid-input';
    default:
      return 'unknown';
  }
}

export function mapSupabaseFunctionError(error: unknown): AppError {
  const parsed = parseFunctionErrorBody(error);

  const statusFromContext = (() => {
    const context = getProp(error, 'context');
    const response = getProp(context, 'response');
    const statusValue = getProp(response, 'status');
    return typeof statusValue === 'number' ? statusValue : undefined;
  })();

  const statusValue = getProp(error, 'status');
  const status = parsed.status ?? statusFromContext ?? (typeof statusValue === 'number' ? statusValue : undefined);

  const message = parsed.message || getErrorMessage(error, 'Request failed');

  const code = parsed.reason ? mapReasonToCode(parsed.reason) : status === 429 ? 'rate-limited' : 'unknown';
  const retryAfterSeconds = status === 429 ? 60 : undefined;
  return new AppError(message, code, { status, retryAfterSeconds });
}

export function getErrorMessage(error: unknown, fallback = 'Please try again.'): string {
  if (error instanceof Error && error.message) return error.message;
  if (isRecord(error)) {
    const message = error.message;
    if (typeof message === 'string' && message) return message;
  }
  return fallback;
}

export function getErrorCode(error: unknown): string | undefined {
  if (!isRecord(error)) return undefined;
  const code = error.code;
  return typeof code === 'string' ? code : undefined;
}
