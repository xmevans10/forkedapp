import { useEffect, useState } from 'react';
import { View, Modal, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

interface GeneratingModalProps {
  isVisible: boolean;
  progress: number;
  imageSkipped?: boolean;
  imageSkipReason?: string | null;
  imageRetryTime?: number | null;
}

const LOADING_MESSAGES = [
  { icon: '🔮', text: 'Summoning culinary magic...' },
  { icon: '👨‍🍳', text: 'Consulting with AI chefs...' },
  { icon: '📖', text: 'Flipping through recipe books...' },
  { icon: '🎨', text: 'Crafting the perfect dish...' },
  { icon: '✨', text: 'Adding a pinch of AI magic...' },
  { icon: '🧪', text: 'Mixing ingredients with science...' },
  { icon: '🌟', text: 'Creating something delicious...' },
  { icon: '🍳', text: 'Cooking up your recipe...' },
];

export const GeneratingModal = ({ isVisible, progress, imageSkipped = false, imageSkipReason, imageRetryTime }: GeneratingModalProps) => {
  const { colors } = useTheme();
  const [currentMessage, setCurrentMessage] = useState(0);
  const [spinValue] = useState(new Animated.Value(0));
  const [pulseValue] = useState(new Animated.Value(1));
  const [sparkleValue] = useState(new Animated.Value(0));

  useEffect(() => {
    // Spin animation
    Animated.loop(
      Animated.timing(spinValue, {
        toValue: 1,
        duration: 3000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();

    // Pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseValue, {
          toValue: 1.2,
          duration: 800,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
        Animated.timing(pulseValue, {
          toValue: 1,
          duration: 800,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Sparkle animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleValue, {
          toValue: 1,
          duration: 1500,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
        Animated.timing(sparkleValue, {
          toValue: 0,
          duration: 1500,
          easing: Easing.ease,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    // Rotate messages every 2.5 seconds
    const interval = setInterval(() => {
      setCurrentMessage((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 2500);

    return () => clearInterval(interval);
  }, []);

  const spin = spinValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const sparkleOpacity = sparkleValue.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.3, 1, 0.3],
  });

  if (!isVisible) return null;

  const message = LOADING_MESSAGES[currentMessage];

  return (
    <Modal
      visible={isVisible}
      transparent={true}
      animationType="fade"
    >
      <View style={{
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
      }}>
        <View style={{
          backgroundColor: colors.background,
          borderRadius: 32,
          padding: 48,
          alignItems: 'center',
          maxWidth: 400,
          width: '100%',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 20 },
          shadowOpacity: 0.3,
          shadowRadius: 30,
          elevation: 20,
        }}>
          {/* Animated Chef Hat Icon */}
          <Animated.View style={{
            transform: [
              { rotate: spin },
              { scale: pulseValue },
            ],
            marginBottom: 32,
          }}>
            <View style={{
              width: 120,
              height: 120,
              borderRadius: 60,
              backgroundColor: colors.accentPrimary + '20',
              justifyContent: 'center',
              alignItems: 'center',
            }}>
              <Ionicons name="restaurant" size={64} color={colors.accentPrimary} />
            </View>
          </Animated.View>

          {/* Sparkles */}
          <Animated.View style={{
            position: 'absolute',
            top: 40,
            right: 40,
            opacity: sparkleOpacity,
          }}>
            <Text style={{ fontSize: 32 }}>✨</Text>
          </Animated.View>
          <Animated.View style={{
            position: 'absolute',
            top: 60,
            left: 50,
            opacity: sparkleOpacity,
          }}>
            <Text style={{ fontSize: 24 }}>⭐</Text>
          </Animated.View>
          <Animated.View style={{
            position: 'absolute',
            bottom: 140,
            right: 60,
            opacity: sparkleOpacity,
          }}>
            <Text style={{ fontSize: 28 }}>💫</Text>
          </Animated.View>

          {/* Main Title */}
          <Text size="xl" weight="bold" style={{
            color: colors.text,
            marginBottom: 12,
            textAlign: 'center',
          }}>
            Recipe Magic Happening
          </Text>

          {/* Animated Message */}
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            marginBottom: 32,
            minHeight: 32,
          }}>
            <Text style={{ fontSize: 24 }}>{message.icon}</Text>
            <Text size="base" style={{
              color: colors.textSecondary,
              textAlign: 'center',
            }}>
              {message.text}
            </Text>
          </View>

          {/* Progress Bar */}
          <View style={{
            width: '100%',
            height: 8,
            backgroundColor: colors.backgroundSecondary,
            borderRadius: 4,
            overflow: 'hidden',
            marginBottom: 12,
          }}>
            <Animated.View style={{
              height: '100%',
              width: `${progress}%`,
              backgroundColor: colors.accentPrimary,
              borderRadius: 4,
            }} />
          </View>

          {/* Progress Text */}
          <Text size="sm" weight="medium" style={{
            color: colors.accentPrimary,
          }}>
            {Math.round(progress)}%
          </Text>

          {/* Fun subtext or image skip notice */}
          {imageSkipped && progress >= 90 ? (
            <Text size="sm" style={{
              color: colors.textSecondary,
              marginTop: 16,
              textAlign: 'center',
              paddingHorizontal: 16,
            }}>
              {imageSkipReason === 'quota-cooldown' && imageRetryTime ? (
                `📸 Image generation temporarily unavailable. Will retry in ${Math.ceil((imageRetryTime - Date.now()) / 60000)} minutes.`
              ) : imageSkipReason === 'manually-disabled' ? (
                '📸 Image generation is currently disabled.'
              ) : (
                '📸 Image generation temporarily unavailable - your recipe is ready!'
              )}
            </Text>
          ) : (
            <Text size="xs" style={{
              color: colors.textSecondary,
              marginTop: 16,
              textAlign: 'center',
            }}>
              Behind the scenes with AI 🤖
            </Text>
          )}
        </View>
      </View>
    </Modal>
  );
};


