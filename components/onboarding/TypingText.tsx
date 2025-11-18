import { useState, useEffect, useRef } from 'react';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

interface TypingTextProps {
  text: string;
  delay?: number; // Delay before starting animation (default: 3000ms)
  speed?: number; // Speed per character in ms (default: ~6ms for ~250ms total)
  onDone?: () => void;
  color?: string;
  size?: 'xs' | 'sm' | 'base' | 'lg' | 'xl' | 'xxl';
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  enableCursor?: boolean; // Whether to show blinking cursor (default: true)
  isVisible?: boolean; // Whether the containing slide is visible
}

export function TypingText({
  text,
  delay = 3000, // 3 seconds before typing starts
  speed = 6, // ~6ms per char for ~250ms total animation
  onDone,
  color,
  size = 'base',
  weight = 'regular',
  enableCursor = true,
  isVisible = true,
}: TypingTextProps) {
  const { colors } = useTheme();
  const [displayText, setDisplayText] = useState('');
  const [hasStarted, setHasStarted] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [showCursor, setShowCursor] = useState(true);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const cursorIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Cursor blinking effect - starts immediately if enabled
  useEffect(() => {
    if (enableCursor) {
      cursorIntervalRef.current = setInterval(() => {
        setShowCursor(prev => !prev);
      }, 530); // Standard cursor blink rate
    }

    return () => {
      if (cursorIntervalRef.current) {
        clearInterval(cursorIntervalRef.current);
      }
    };
  }, [enableCursor]);

  // Reset animation when slide becomes visible
  useEffect(() => {
    if (isVisible) {
      setDisplayText('');
      setHasStarted(false);
      setIsComplete(false);
    }
  }, [isVisible]);

  useEffect(() => {
    if (isComplete) return; // Only animate once

    if (!hasStarted) {
      // Initial delay before starting
      timeoutRef.current = setTimeout(() => {
        setHasStarted(true);
      }, delay);
      return;
    }

    if (hasStarted && displayText.length < text.length) {
      // Type next character
      timeoutRef.current = setTimeout(() => {
        setDisplayText(text.slice(0, displayText.length + 1));
      }, speed);
    } else if (displayText.length === text.length && !isComplete) {
      // Animation complete
      setIsComplete(true);
      onDone?.();
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [hasStarted, displayText, text, delay, speed, onDone, isComplete]);

  return (
    <Text
      size={size}
      weight={weight}
      style={{ color: color || colors.text }}
    >
      {displayText}{enableCursor && showCursor ? '|' : ' '}
    </Text>
  );
}
