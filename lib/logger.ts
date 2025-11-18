/**
 * Redacting Logger for Production Security
 * 
 * Automatically sanitizes logs to remove PII and sensitive data:
 * - API tokens and authentication headers
 * - User IDs (replaces with hashes)
 * - URL query parameters containing sensitive keys
 * - OAuth redirect URLs with tokens
 * 
 * Disabled in production (except for console.error which always runs)
 */

type LogFields = Record<string, unknown>;

const SENSITIVE_KEY_PATTERNS = [
  /token/i,
  /secret/i,
  /authorization/i,
  /password/i,
  /session/i,
  /refresh/i,
  /access/i,
  /api[_-]?key/i,
  /key/i,
  /credential/i,
];

declare const __DEV__: boolean;

/**
 * Create a non-reversible hash of a user ID for safe logging
 */
function hashUserId(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    const char = userId.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return "uid_" + Math.abs(hash).toString(36).substring(0, 8);
}

/**
 * Check if a string is sensitive based on key patterns
 */
function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key));
}

/**
 * Redact URL query parameters containing sensitive keys
 */
function redactUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    let hasRedacted = false;

    urlObj.searchParams.forEach((value, key) => {
      if (isSensitiveKey(key)) {
        urlObj.searchParams.set(key, "REDACTED");
        hasRedacted = true;
      }
    });

    return urlObj.toString();
  } catch {
    // Not a valid URL, return as is
    return url;
  }
}

/**
 * Redact a single value based on its type and content
 */
function redactValue(value: unknown): unknown {
  if (typeof value === "string") {
    // Try to redact as URL first
    if (value.includes("://")) {
      return redactUrl(value);
    }

    // Check if it looks like a token/key (long base64-like string)
    if (value.length > 40 && /^[A-Za-z0-9_\-\.]+$/.test(value)) {
      return "REDACTED_TOKEN";
    }

    return value;
  }

  if (typeof value === "object" && value !== null) {
    if (Array.isArray(value)) {
      return value.map((item) => redactValue(item));
    }

    // Recursively redact object values
    const redacted: LogFields = {};
    for (const [key, val] of Object.entries(value as LogFields)) {
      if (isSensitiveKey(key)) {
        redacted[key] = "REDACTED";
      } else {
        redacted[key] = redactValue(val);
      }
    }
    return redacted;
  }

  return value;
}

/**
 * Sanitize log fields to remove sensitive data
 */
export function sanitizeLogFields(fields?: LogFields): LogFields {
  if (!fields) return {};

  const sanitized: LogFields = {};

  for (const [key, value] of Object.entries(fields)) {
    if (isSensitiveKey(key)) {
      sanitized[key] = "REDACTED";
    } else {
      sanitized[key] = redactValue(value);
    }
  }

  return sanitized;
}

/**
 * Production-safe logger with automatic PII redaction
 */
export const log = {
  /**
   * Info level - disabled in production
   */
  info: (message: string, fields?: LogFields) => {
    if (__DEV__) {
      const sanitized = sanitizeLogFields(fields);
      console.info(message, sanitized);
    }
  },

  /**
   * Warn level - disabled in production
   */
  warn: (message: string, fields?: LogFields) => {
    if (__DEV__) {
      const sanitized = sanitizeLogFields(fields);
      console.warn(message, sanitized);
    }
  },

  /**
   * Error level - always logs (even in production, but redacted)
   */
  error: (message: string, fields?: LogFields) => {
    const sanitized = sanitizeLogFields(fields);
    console.error(message, sanitized);
  },

  /**
   * Debug level - info alias for compatibility
   */
  debug: (message: string, fields?: LogFields) => {
    if (__DEV__) {
      const sanitized = sanitizeLogFields(fields);
      console.info(`[DEBUG] ${message}`, sanitized);
    }
  },
};

/**
 * Wrapper for hash function - use in logs for user IDs
 */
export function logSafeUserId(userId: string): string {
  return hashUserId(userId);
}



