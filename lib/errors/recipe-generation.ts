/**
 * Standardized Recipe Generation Error Types
 * Provides consistent error categorization and user-friendly messages
 */

export interface RecipeGenerationError extends Error {
  status?: number;
  code?: string;
  cause?: Error;
  retryable?: boolean;
  retryAfterSeconds?: number;
}

export type ErrorCategory =
  | 'quota-exceeded'
  | 'rate-limited'
  | 'service-unavailable'
  | 'timeout'
  | 'permission-denied'
  | 'generation-failed'
  | 'invalid-input'
  | 'billing-delinquent'
  | 'user-banned'
  | 'hard-cap-exceeded';

/**
 * Create a standardized recipe generation error
 */
export function createRecipeGenerationError(
  message: string,
  category: ErrorCategory,
  options?: {
    status?: number;
    cause?: Error;
    retryable?: boolean;
  }
): RecipeGenerationError {
  const error = new Error(message) as RecipeGenerationError;
  error.code = category;
  error.status = options?.status;
  error.cause = options?.cause;
  error.retryable = options?.retryable ?? isRetryableCategory(category);
  return error;
}

/**
 * Check if an error category is retryable
 */
function isRetryableCategory(category: ErrorCategory): boolean {
  return ['rate-limited', 'service-unavailable', 'timeout'].includes(category);
}

/**
 * Categorize an error based on its message and status
 */
export function categorizeError(error: Error | unknown): ErrorCategory {
  const errorAny = error as any;
  const status = errorAny?.status ?? errorAny?.statusCode ?? errorAny?.code;
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();

  // Check HTTP status codes first
  if (status === 429) {
    // Distinguish between rate limiting and quota exhaustion
    if (
      msg.includes('resource has been exhausted') ||
      msg.includes('quota') ||
      msg.includes('quota exceeded')
    ) {
      return 'quota-exceeded';
    }
    return 'rate-limited';
  }

  if (status === 402 || status === 403) {
    return 'permission-denied';
  }

  if (status === 503 || status === 500 || status === 502 || status === 504) {
    return 'service-unavailable';
  }

  // Fallback to message-based detection
  if (
    msg.includes('429') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('quota exceeded') ||
    msg.includes('resource has been exhausted')
  ) {
    return 'quota-exceeded';
  }

  if (msg.includes('503') || msg.includes('500') || msg.includes('502') || msg.includes('504')) {
    return 'service-unavailable';
  }

  if (msg.includes('timeout') || msg.includes('timed out')) {
    return 'timeout';
  }

  if (msg.includes('permission') || msg.includes('unauthorized') || msg.includes('forbidden')) {
    return 'permission-denied';
  }

  if (msg.includes('empty') || msg.includes('invalid')) {
    return 'invalid-input';
  }

  return 'generation-failed';
}

/**
 * Get user-friendly error message based on category
 */
export function getUserFriendlyMessage(category: ErrorCategory, originalMessage?: string): string {
  switch (category) {
    case 'quota-exceeded':
      return 'Weekly quota reached. Resets Monday UTC. Upgrade for unlimited.';
    case 'rate-limited':
      return 'You\'re temporarily rate limited. Try again in a minute.';
    case 'service-unavailable':
      return 'Our AI service is experiencing high demand. Please try again in a few minutes.';
    case 'timeout':
      return 'Request timed out. Please try again.';
    case 'permission-denied':
      return 'You don\'t have permission to perform this action.';
    case 'billing-delinquent':
      return 'Your billing information needs attention before you can continue.';
    case 'user-banned':
      return 'Your account is currently suspended. Please contact support.';
    case 'hard-cap-exceeded':
      return 'You have reached the maximum generation limit for your plan.';
    case 'invalid-input':
      return originalMessage || 'Invalid input provided. Please check your request.';
    case 'generation-failed':
    default:
      return originalMessage || 'Recipe generation is temporarily unavailable. Please try again later.';
  }
}

/**
 * Check if error is quota-related
 */
export function isQuotaError(error: Error | unknown): boolean {
  const category = categorizeError(error);
  return category === 'quota-exceeded' || category === 'rate-limited';
}

/**
 * Check if error is retryable
 */
export function isRetryableError(error: Error | unknown): boolean {
  const errorAny = error as any;
  if (errorAny?.retryable !== undefined) {
    return errorAny.retryable;
  }
  const category = categorizeError(error);
  return isRetryableCategory(category);
}

/**
 * Type guard to check if error is a RecipeGenerationError
 */
export function isRecipeGenerationError(error: unknown): error is RecipeGenerationError {
  return error instanceof Error && 'code' in error;
}

/**
 * Extract retry-after seconds from HTTP response headers or error
 */
export function extractRetryAfterSeconds(error: unknown): number | undefined {
  const errorAny = error as any;

  // Check for retry-after header
  if (errorAny?.headers?.['retry-after']) {
    const retryAfter = parseInt(errorAny.headers['retry-after'], 10);
    if (!isNaN(retryAfter) && retryAfter > 0) {
      return retryAfter;
    }
  }

  // Check for direct retryAfterSeconds property
  if (errorAny?.retryAfterSeconds !== undefined) {
    return errorAny.retryAfterSeconds;
  }

  // Default fallback for rate limiting (typically 60 seconds)
  if (errorAny?.status === 429) {
    return 60;
  }

  return undefined;
}

/**
 * Parse edge function error response body to extract structured error details
 * Edge functions return JSON with error, message, and context fields
 */
function parseEdgeFunctionErrorBody(error: any): {
  reason?: string;
  message?: string;
  status?: number;
} {
  // Try to extract response body from various error structures
  const responseBody = 
    error?.context?.response?.data ||
    error?.context?.data ||
    error?.data ||
    error?.body;

  if (!responseBody || typeof responseBody !== 'object') {
    return {};
  }

  // Parse JSON if it's a string
  let parsed: any = responseBody;
  if (typeof responseBody === 'string') {
    try {
      parsed = JSON.parse(responseBody);
    } catch {
      return {};
    }
  }

  return {
    reason: parsed.error || parsed.reason,
    message: parsed.message,
    status: parsed.status || error?.context?.response?.status || error?.status,
  };
}

/**
 * Map edge function error reason to error category
 */
function mapReasonToCategory(reason?: string): ErrorCategory {
  if (!reason) {
    return 'generation-failed';
  }

  const normalized = reason.toLowerCase();
  
  switch (normalized) {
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
      return 'user-banned';
    case 'hard_cap_exceeded':
    case 'hard-cap-exceeded':
      return 'hard-cap-exceeded';
    case 'service_unavailable':
    case 'service-unavailable':
      return 'service-unavailable';
    case 'invalid_input':
    case 'invalid-input':
      return 'invalid-input';
    default:
      return 'generation-failed';
  }
}

/**
 * Map Supabase function errors to standardized errors with status and category
 * Extracts structured error details from edge function response bodies
 */
export function mapFunctionError(error: any): RecipeGenerationError {
  // Parse structured error from response body
  const parsed = parseEdgeFunctionErrorBody(error);
  const status = parsed.status ?? error?.context?.response?.status ?? error?.status ?? 500;
  
  // Use structured message if available, otherwise fall back to error message
  let message = parsed.message;
  if (!message) {
    if (error instanceof Error) {
      message = error.message;
    } else if (error && typeof error === 'object' && 'message' in error) {
      message = String(error.message);
    } else {
      message = String(error);
    }
  }
  message = message || 'Generation failed';

  // Map reason to category, or categorize based on status/message
  const category = parsed.reason 
    ? mapReasonToCategory(parsed.reason)
    : categorizeError({ message, status } as Error);

  const originalError = error instanceof Error ? error : new Error(String(error));

  return createRecipeGenerationError(message, category, {
    status,
    cause: originalError,
  });
}
