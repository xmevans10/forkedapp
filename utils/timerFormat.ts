/**
 * Timer formatting utilities
 */

/**
 * Format remaining milliseconds as MM:SS string
 * @param remainingMs - Remaining time in milliseconds
 * @returns Formatted time string (e.g., "05:30" for 5 minutes 30 seconds)
 */
export function formatTimerTime(remainingMs: number): string {
  // Handle negative values and zero
  if (remainingMs <= 0) {
    return '0:00';
  }

  // Convert to seconds and calculate minutes/seconds
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  // Format as MM:SS
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

