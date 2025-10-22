/**
 * UpgradeCTA Component
 * Compact banner promoting tier upgrades with dynamic messaging
 */

import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { UsageData } from '@types/billing';

interface UpgradeCTAProps {
  variant: 'approaching-limit' | 'feature-locked' | 'general';
  currentUsage?: UsageData;
  onUpgrade: () => void;
  onDismiss: () => void;
}

const DISMISSAL_KEY = '@upgrade_cta_dismissed';
const DISMISSAL_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days

const VARIANT_CONFIG = {
  'approaching-limit': {
    icon: 'warning' as const,
    title: 'Running low on recipes',
    getMessage: (usage?: UsageData) => {
      if (!usage) return 'Upgrade to continue creating';
      const percentage = Math.round((usage.recipes_used / 10) * 100); // Assuming free tier
      return `${percentage}% of your quota used - Upgrade now`;
    },
    gradientColors: ['#F59E0B', '#EF4444'],
  },
  'feature-locked': {
    icon: 'lock-closed' as const,
    title: 'Unlock unlimited images',
    getMessage: () => 'Get Pro for unlimited recipe images',
    gradientColors: ['#8B5CF6', '#6366F1'],
  },
  general: {
    icon: 'sparkles' as const,
    title: 'Get more recipes',
    getMessage: () => 'Upgrade to Plus for 100 recipes per month',
    gradientColors: ['#10B981', '#3B82F6'],
  },
};

export function UpgradeCTA({ variant, currentUsage, onUpgrade, onDismiss }: UpgradeCTAProps) {
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);
  const [slideAnim] = useState(new Animated.Value(-100));

  useEffect(() => {
    checkDismissalStatus();
  }, []);

  useEffect(() => {
    if (visible) {
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 50,
        friction: 7,
      }).start();
    }
  }, [visible]);

  const checkDismissalStatus = async () => {
    try {
      const dismissed = await AsyncStorage.getItem(DISMISSAL_KEY);
      if (dismissed) {
        const dismissedTime = parseInt(dismissed, 10);
        const now = Date.now();
        if (now - dismissedTime < DISMISSAL_DURATION) {
          // Still dismissed
          return;
        }
      }
      setVisible(true);
    } catch (error) {
      console.error('[UpgradeCTA] Error checking dismissal:', error);
      setVisible(true);
    }
  };

  const handleDismiss = async () => {
    try {
      await AsyncStorage.setItem(DISMISSAL_KEY, Date.now().toString());
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        setVisible(false);
        onDismiss();
      });
    } catch (error) {
      console.error('[UpgradeCTA] Error saving dismissal:', error);
    }
  };

  if (!visible) {
    return null;
  }

  const config = VARIANT_CONFIG[variant];

  return (
    <Animated.View
      style={[
        styles.container,
        {
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <LinearGradient
        colors={config.gradientColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.gradient}
      >
        <View style={styles.content}>
          <View style={styles.iconContainer}>
            <Ionicons name={config.icon} size={24} color="#FFFFFF" />
          </View>
          <View style={styles.textContainer}>
            <Text size="sm" weight="semibold" style={{ color: '#FFFFFF' }}>
              {config.title}
            </Text>
            <Text size="xs" style={{ color: 'rgba(255, 255, 255, 0.9)' }}>
              {config.getMessage(currentUsage)}
            </Text>
          </View>
          <TouchableOpacity onPress={onUpgrade} style={styles.upgradeButton}>
            <Text size="sm" weight="bold" style={{ color: '#FFFFFF' }}>
              Upgrade
            </Text>
            <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={handleDismiss} style={styles.dismissButton}>
          <Ionicons name="close" size={20} color="rgba(255, 255, 255, 0.8)" />
        </TouchableOpacity>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  gradient: {
    padding: 16,
    position: 'relative',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
    gap: 2,
  },
  upgradeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  dismissButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    padding: 4,
  },
});

