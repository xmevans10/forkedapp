/**
 * Shared logging utilities for Edge Functions
 * Provides consistent logging interface with PII protection
 */

export interface Logger {
  info: (message: string, data?: any) => void;
  warn: (message: string, data?: any) => void;
  error: (message: string, data?: any) => void;
}

export const logger: Logger = {
  info: (message: string, data?: any) => {
    console.log(`[INFO] ${message}`, data ? JSON.stringify(data) : '');
  },
  warn: (message: string, data?: any) => {
    console.warn(`[WARN] ${message}`, data ? JSON.stringify(data) : '');
  },
  error: (message: string, data?: any) => {
    console.error(`[ERROR] ${message}`, data ? JSON.stringify(data) : '');
  },
};

export function hashUserId(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    const char = userId.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return "uid_" + Math.abs(hash).toString(36).substring(0, 8);
}

export function structuredLog(event: string, data: Record<string, any>): void {
  console.info(JSON.stringify({
    ev: event,
    ...data,
    timestamp: new Date().toISOString(),
  }));
}

export function structuredLogWithUser(event: string, userId: string, data: Record<string, any>): void {
  structuredLog(event, { uid: hashUserId(userId), ...data });
}

