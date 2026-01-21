/**
 * Redacting Logger for Production Security
 * 
 * Automatically sanitizes logs to remove PII and sensitive data:
 * - API tokens and authentication headers
 * - User IDs (replaces with hashes)
 * - URL query parameters containing sensitive keys
 * - OAuth redirect URLs with tokens
 * 
 * Respects LOG_LEVEL env (debug|info|warn|error) with defaults of debug (dev) and info (prod)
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

type LogLevel = "debug" | "info" | "warn" | "error";

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function parseLogLevel(level?: string | null): LogLevel {
  if (!level) {
    return __DEV__ ? "debug" : "info";
  }

  const normalized = level.toLowerCase() as LogLevel;
  if (normalized === "debug" || normalized === "info" || normalized === "warn" || normalized === "error") {
    return normalized;
  }

  return __DEV__ ? "debug" : "info";
}

const LOG_LEVEL = (() => {
  try {
    if (typeof process !== "undefined" && process?.env?.LOG_LEVEL) {
      return parseLogLevel(process.env.LOG_LEVEL);
    }
  } catch {
    // Ignore env parsing failures
  }
  return parseLogLevel();
})();

// Default patterns to filter out noisy Sentry logs
const DEFAULT_SENTRY_FILTER_PATTERNS = [
  'Sentry Logger',
  '[Tracing]',
  '[NativeFrames]',
  '[AppStart]',
  '[Measurements]',
  '[TimeToDisplay]',
];

// Parse log filter patterns from environment variable
// Format: comma-separated list of prefixes to exclude (e.g., "[DEBUG] [Layout],[DEBUG] navigation")
const LOG_FILTER_PATTERNS = (() => {
  const patterns = [...DEFAULT_SENTRY_FILTER_PATTERNS];
  
  try {
    if (typeof process !== "undefined" && process?.env?.LOG_FILTER) {
      const filterStr = process.env.LOG_FILTER;
      if (filterStr && filterStr.trim()) {
        const envPatterns = filterStr.split(',').map(pattern => pattern.trim()).filter(Boolean);
        patterns.push(...envPatterns);
      }
    }
  } catch {
    // Ignore env parsing failures
  }
  return patterns;
})();

function shouldLog(level: LogLevel): boolean {
  const currentPriority = LOG_LEVEL_PRIORITY[LOG_LEVEL];
  const levelPriority = LOG_LEVEL_PRIORITY[level];
  return levelPriority >= currentPriority;
}

function shouldFilterMessage(message: string): boolean {
  if (LOG_FILTER_PATTERNS.length === 0) {
    return false;
  }
  // Check if message starts with any of the filter patterns
  return LOG_FILTER_PATTERNS.some(pattern => message.startsWith(pattern));
}

function outputLog(level: LogLevel, method: "info" | "warn" | "error", message: string, fields?: LogFields) {
  if (!shouldLog(level)) {
    return;
  }

  // Apply log filtering if configured
  if (shouldFilterMessage(message)) {
    return;
  }

  const sanitized = sanitizeLogFields(fields);
  console[method](message, sanitized);
}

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
    urlObj.searchParams.forEach((_value, key) => {
      if (isSensitiveKey(key)) {
        urlObj.searchParams.set(key, "REDACTED");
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
   * Info level - available in production (redacted)
   */
  info: (message: string, fields?: LogFields) => {
    outputLog("info", "info", message, fields);
  },

  /**
   * Warn level - available in production (redacted)
   */
  warn: (message: string, fields?: LogFields) => {
    outputLog("warn", "warn", message, fields);
  },

  /**
   * Error level - always logs (even in production, but redacted)
   */
  error: (message: string, fields?: LogFields) => {
    outputLog("error", "error", message, fields);
  },

  /**
   * Debug level - info alias for compatibility
   */
  debug: (message: string, fields?: LogFields) => {
    outputLog("debug", "info", `[DEBUG] ${message}`, fields);
  },
};

/**
 * Wrapper for hash function - use in logs for user IDs
 */
export function logSafeUserId(userId: string): string {
  return hashUserId(userId);
}
