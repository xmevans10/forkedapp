import { useEffect, useCallback, useRef } from 'react';
import { View, TouchableOpacity, Animated, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { useTheme } from '@contexts';

export type BannerType = 'success' | 'info' | 'error' | 'warning';

export interface BannerNotificationProps {
  message: string;
  type?: BannerType;
  duration?: number;
  onDismiss?: () => void;
  visible: boolean;
}

export function BannerNotification({
  message,
  type = 'info',
  duration = 4000,
  onDismiss,
  visible,
}: BannerNotificationProps) {
  const { colors } = useTheme();
  const slideAnim = useRef(new Animated.Value(-100)).current;

  const handleDismiss = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: -100,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      onDismiss?.();
    });
  }, [slideAnim, onDismiss]);

  useEffect(() => {
    if (visible) {
      // Slide in
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 65,
        friction: 11,
      }).start();

      // Auto-dismiss after duration (but not for info banners during generation)
      if (duration > 0 && type !== 'info') {
        const timer = setTimeout(() => {
          handleDismiss();
        }, duration);

        return () => clearTimeout(timer);
      }
    } else {
      // Slide out
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }

    return undefined;
  }, [visible, duration, type, slideAnim, handleDismiss]);

  const getBackgroundColor = () => {
    switch (type) {
      case 'success':
        return '#10B981'; // green-500
      case 'error':
        return '#EF4444'; // red-500
      case 'warning':
        return '#F59E0B'; // amber-500
      case 'info':
      default:
        return colors.accentPrimary;
    }
  };

  const getIcon = () => {
    switch (type) {
      case 'success':
        return 'checkmark-circle';
      case 'error':
        return 'alert-circle';
      case 'warning':
        return 'warning';
      case 'info':
      default:
        return 'information-circle';
    }
  };

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View
        style={[
          styles.banner,
          {
            backgroundColor: getBackgroundColor(),
          },
        ]}
      >
        <Ionicons name={getIcon()} size={24} color="#FFFFFF" />
        
        <Text
          size="sm"
          weight="medium"
          style={styles.text}
        >
          {message}
        </Text>

        <TouchableOpacity
          onPress={handleDismiss}
          style={styles.closeButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
  },
  banner: {
    marginTop: 50, // Account for status bar
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  text: {
    flex: 1,
    color: '#FFFFFF',
    marginLeft: 12,
  },
  closeButton: {
    padding: 4,
    marginLeft: 8,
  },
});
