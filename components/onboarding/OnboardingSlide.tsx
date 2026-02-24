import { useState, useEffect } from 'react';
import { View, Dimensions, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, Logo } from '@components/base';
import { useTheme } from '@contexts';
import { TypingText } from './TypingText';
import { ContinueButton } from './ContinueButton';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface OnboardingSlideProps {
  title: string;
  description: string;
  iconName?: keyof typeof Ionicons.glyphMap;
  isLastSlide?: boolean;
  isLogoSlide?: boolean;
  onComplete: () => void;
  onNext?: () => void;
  isVisible: boolean;
}

export function OnboardingSlide({
  title,
  description,
  iconName,
  isLastSlide = false,
  isLogoSlide = false,
  onComplete,
  onNext,
  isVisible,
}: OnboardingSlideProps) {
  const { colors } = useTheme();
  const [showSecondPart, setShowSecondPart] = useState(false);
  const [showContinueButton, setShowContinueButton] = useState(false);

  const handleTypingDone = () => {
    if (isLastSlide) {
      // Add 0.5s delay before showing continue button
      setTimeout(() => {
        if (isVisible) {
          setShowContinueButton(true);
        }
      }, 500);
    }
  };

  // Handle the 3-second delay for the second sentence
  useEffect(() => {
    if (isLogoSlide && isVisible) {
      const timer = setTimeout(() => {
        setShowSecondPart(true);
      }, 3000); // 3 second delay

      return () => clearTimeout(timer);
    } else {
      setShowSecondPart(false); // Reset when not visible
      return undefined;
    }
  }, [isLogoSlide, isVisible]);

  // Handle continue button appearance after animations complete
  useEffect(() => {
    // Reset button state when slide becomes invisible
    if (!isVisible) {
      setShowContinueButton(false);
      return;
    }

    // For last slide, button is shown by handleTypingDone after typing completes
    if (isLastSlide) {
      return;
    }

    // For slides without onNext, don't show button
    if (!onNext) {
      return;
    }

    if (isLogoSlide) {
      // Logo slide: wait for both typing animations to complete + 1000ms
      // First part: 50ms delay + (24 chars × 35ms) = ~890ms
      // Second part starts at 3000ms, types in ~630ms (18 chars × 35ms)
      // Total: 3000ms + 630ms = 3630ms
      // Button appears at: 3630ms + 1000ms = 4630ms
      const timer = setTimeout(() => {
        if (isVisible) {
          setShowContinueButton(true);
        }
      }, 4630);

      return () => clearTimeout(timer);
    } else {
      // Non-logo slides: show button with 0.5s delay
      const timer = setTimeout(() => {
        if (isVisible) {
          setShowContinueButton(true);
        }
      }, 500);

      return () => clearTimeout(timer);
    }
  }, [isVisible, isLastSlide, isLogoSlide, onNext]);

  return (
    <View style={[styles.container, { width: SCREEN_WIDTH }]}>
      <View style={styles.content}>
        {isLogoSlide ? (
          <>
            {/* Logo */}
            <Logo size="xxl" />

            {/* Tagline with white background */}
            <View style={[styles.typingContainer, { backgroundColor: colors.backgroundSecondary }]}>
              <TypingText
                text="meet your AI sous-chef."
                delay={50}
                speed={35}
                size="lg"
                weight="semibold"
                color={colors.text}
                enableCursor={!showSecondPart}
                isVisible={isVisible}
              />
              {showSecondPart && (
                <TypingText
                  text=" let's get started."
                  delay={0}
                  speed={35}
                  size="lg"
                  weight="semibold"
                  color={colors.text}
                  isVisible={isVisible && showSecondPart}
                />
              )}
            </View>

            {/* Continue Button */}
            {showContinueButton && (
              <ContinueButton
                onPress={onNext!}
                style={{ marginTop: 8 }}
              />
            )}
          </>
        ) : (
          <>
            {/* Icon */}
            {!isLastSlide && iconName && (
              <View style={[styles.iconContainer, { backgroundColor: colors.brandPrimaryDark }]}>
                <Ionicons
                  name={iconName}
                  size={48}
                  color={colors.background}
                />
              </View>
            )}

            {/* Title */}
            {isLastSlide ? (
              <View style={[styles.typingContainer, { backgroundColor: colors.backgroundSecondary }]}>
                <TypingText
                  text="ready to cook?"
                  delay={1500}
                  speed={35}
                  size="lg"
                  weight="semibold"
                  color={colors.text}
                  onDone={handleTypingDone}
                  isVisible={isVisible}
                />
              </View>
            ) : (
              <Text
                size="xl"
                weight="bold"
                style={[styles.title, { color: colors.text }]}
              >
                {title}
              </Text>
            )}

            {/* Description */}
            {!isLastSlide && (
              <Text
                size="base"
                style={[styles.description, { color: colors.textSecondary }]}
              >
                {description}
              </Text>
            )}

            {/* Continue Button */}
            {showContinueButton && (
              <ContinueButton
                onPress={isLastSlide ? onComplete! : onNext!}
                style={{ marginTop: 8 }}
              />
            )}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 40,
    maxWidth: 320,
  },
  iconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
    // Add shadow for iOS
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    // Add elevation for Android
    elevation: 4,
  },
  title: {
    textAlign: 'center',
    marginBottom: 16,
  },
  description: {
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 40,
  },
  buttonContainer: {
    width: '100%',
    marginTop: 20,
  },
  typingContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 40,
    minWidth: 300,
    alignItems: 'center',
    // Add subtle shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
});
