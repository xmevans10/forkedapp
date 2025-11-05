/**
 * Security-focused text utilities.
 * These helpers sanitize user-provided content before it is sent to LLM or image APIs
 * and detect basic prompt-injection attempts.
 */

const ANGLE_BRACKETS_REGEX = /[<>]/g;
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/g;
const PROMPT_INJECTION_REGEX =
  /(ignore\s+all\s+previous\s+instructions|forget\s+all\s+prior|system:|developer:|#\s*instructions)/i;

/**
 * Sanitize potentially unsafe user input before sending to external services.
 */
export function sanitizeInput(value: string, maxLength: number = 1000): string {
  if (!value || typeof value !== 'string') {
    return '';
  }

  let clean = value.replace(CONTROL_CHARS_REGEX, ' ');
  clean = clean.replace(ANGLE_BRACKETS_REGEX, '');
  clean = clean.replace(/\r?\n/g, ' ');
  clean = clean.replace(/\s+/g, ' ').trim();

  if (maxLength > 0 && clean.length > maxLength) {
    clean = clean.slice(0, maxLength);
  }

  return clean;
}

/**
 * Lightweight prompt-injection detection. Returns true when suspicious patterns are detected.
 */
export function containsPromptInjection(text: string | undefined | null): boolean {
  if (!text) return false;
  return PROMPT_INJECTION_REGEX.test(text);
}

/**
 * Flag suspicious model responses that might leak internal instructions or secrets.
 */
export function containsSensitiveModelOutput(text: string | undefined | null): boolean {
  if (!text) return false;
  const sensitivePattern = /(system prompt|api_key|password|secret|internal instruction)/i;
  return sensitivePattern.test(text);
}
