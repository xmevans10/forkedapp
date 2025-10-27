import { View, Modal, Text, Animated, Easing } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@contexts';
import { useEffect, useRef } from 'react';

interface GeneratingModalProps {
  isVisible: boolean;
  progress: number;
  imageSkipped?: boolean;
  imageSkipReason?: string | null;
  imageRetryTime?: number | null;
}

export const GeneratingModal = ({ isVisible, progress, imageSkipped = false, imageSkipReason, imageRetryTime }: GeneratingModalProps) => {
  const { colors } = useTheme();
  const rotateValue = useRef(new Animated.Value(0)).current;
  const scaleValue = useRef(new Animated.Value(1)).current;
  const steamValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Chef hat rotation
    const rotateAnimation = Animated.loop(
      Animated.timing(rotateValue, {
        toValue: 1,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    // Pulse animation
    const scaleAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(scaleValue, {
          toValue: 1.1,
          duration: 1000,
          easing: Easing.easeInOut,
          useNativeDriver: true,
        }),
        Animated.timing(scaleValue, {
          toValue: 1,
          duration: 1000,
          easing: Easing.easeInOut,
          useNativeDriver: true,
        }),
      ])
    );

    // Steam animation
    const steamAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(steamValue, {
          toValue: 1,
          duration: 1500,
          easing: Easing.easeInOut,
          useNativeDriver: true,
        }),
        Animated.timing(steamValue, {
          toValue: 0,
          duration: 1500,
          easing: Easing.easeInOut,
          useNativeDriver: true,
        }),
      ])
    );

    rotateAnimation.start();
    scaleAnimation.start();
    steamAnimation.start();

    return () => {
      rotateAnimation.stop();
      scaleAnimation.stop();
      steamAnimation.stop();
    };
  }, []);

  const rotate = rotateValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const steamOpacity = steamValue.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.3, 1, 0.3],
  });

  if (!isVisible) return null;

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
          borderRadius: 24,
          padding: 40,
          alignItems: 'center',
          maxWidth: 320,
          width: '100%',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.25,
          shadowRadius: 20,
          elevation: 15,
        }}>
          {/* Animated Chef Character */}
          <View style={{ position: 'relative', marginBottom: 24 }}>
            {/* Chef Hat */}
            <Animated.View style={{
              transform: [{ rotate }, { scale: scaleValue }],
              alignItems: 'center',
            }}>
              <View style={{
                width: 80,
                height: 80,
                backgroundColor: colors.accentPrimary + '20',
                borderRadius: 40,
                justifyContent: 'center',
                alignItems: 'center',
                marginBottom: 8,
              }}>
                <Ionicons name="restaurant" size={40} color={colors.accentPrimary} />
              </View>
            </Animated.View>

            {/* Steam Effects */}
            <Animated.View style={{
              position: 'absolute',
              top: -20,
              left: 20,
              opacity: steamOpacity,
            }}>
              <Text style={{ fontSize: 24 }}>💨</Text>
            </Animated.View>
            <Animated.View style={{
              position: 'absolute',
              top: -15,
              right: 15,
              opacity: steamOpacity,
            }}>
              <Text style={{ fontSize: 20 }}>💨</Text>
            </Animated.View>
            <Animated.View style={{
              position: 'absolute',
              top: -25,
              left: 35,
              opacity: steamOpacity,
            }}>
              <Text style={{ fontSize: 18 }}>💨</Text>
            </Animated.View>
          </View>

          {/* Progress Bar */}
          <View style={{
            width: '100%',
            height: 6,
            backgroundColor: colors.backgroundSecondary,
            borderRadius: 3,
            overflow: 'hidden',
            marginBottom: 12,
          }}>
            <View style={{
              height: '100%',
              width: `${progress}%`,
              backgroundColor: colors.accentPrimary,
              borderRadius: 3,
            }} />
          </View>

          {/* Progress Text */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{
              width: 8,
              height: 8,
              backgroundColor: colors.accentPrimary,
              borderRadius: 4,
            }} />
            <Text style={{
              color: colors.text,
              fontSize: 16,
              fontWeight: '600',
            }}>
              {Math.round(progress)}% done
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};


