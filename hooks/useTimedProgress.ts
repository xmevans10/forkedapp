import { useEffect, useState, useRef } from 'react';

interface UseTimedProgressOptions {
  /** Real progress from store (0-100) */
  realProgress: number;
  /** Duration in milliseconds for full count (0-100) */
  duration: number;
  /** Callback when progress reaches 100 */
  onComplete?: () => void;
}

/**
 * Hook that smoothly counts from 0 to 100 over the specified duration,
 * while also respecting real progress updates. If real progress reaches 100,
 * it quickly completes the display progress.
 */
export function useTimedProgress({
  realProgress,
  duration,
  onComplete,
}: UseTimedProgressOptions): number {
  const [displayProgress, setDisplayProgress] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const isCompleteRef = useRef(false);
  const currentProgressRef = useRef(0);

  useEffect(() => {
    // Reset when real progress resets to 0
    if (realProgress === 0) {
      setDisplayProgress(0);
      startTimeRef.current = null;
      isCompleteRef.current = false;
      currentProgressRef.current = 0;
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // If real progress reaches 100, quickly complete
    if (realProgress >= 100 && !isCompleteRef.current) {
      isCompleteRef.current = true;
      setDisplayProgress(100);
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      onComplete?.();
      return;
    }

    // Start timing when real progress first becomes > 0
    if (startTimeRef.current === null && realProgress > 0) {
      startTimeRef.current = Date.now();
    }

    // If real progress is 100, we're done
    if (realProgress >= 100) {
      return;
    }

    // Set up interval to increment progress smoothly, showing every number 1-100
    if (!intervalRef.current && startTimeRef.current !== null) {
      const startTime = startTimeRef.current;
      const stepInterval = duration / 100; // Update every ~120ms for 12s total (ensures all 1-100 are shown)

      intervalRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const timeBasedProgress = Math.min(100, (elapsed / duration) * 100);

        // Increment counter to ensure every number 1-100 is shown
        // But respect the time-based progress and real progress
        const maxAllowedProgress = Math.min(timeBasedProgress, realProgress || timeBasedProgress);
        
        // Increment by 1 to show every number
        if (currentProgressRef.current < maxAllowedProgress && currentProgressRef.current < 100) {
          currentProgressRef.current = Math.min(100, Math.floor(maxAllowedProgress));
          setDisplayProgress(currentProgressRef.current);
        }

        // Stop when we reach 100 or real progress is complete
        if (currentProgressRef.current >= 100 || realProgress >= 100) {
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
          setDisplayProgress(100);
          currentProgressRef.current = 100;
          if (currentProgressRef.current >= 100 || realProgress >= 100) {
            isCompleteRef.current = true;
            onComplete?.();
          }
        }
      }, stepInterval);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [realProgress, duration, onComplete]);

  return displayProgress;
}

