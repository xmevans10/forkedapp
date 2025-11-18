import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { TimerState } from '@stores/recipe/slices/cookingModeSlice';
import { formatTimerTime } from '@utils/timerFormat';
import { recipeTokens } from '@constants/recipeTokens';

interface TimerCardProps {
  timer: TimerState;
  remainingMs: number;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
}

export const TimerCard: React.FC<TimerCardProps> = ({
  timer,
  remainingMs,
  onStart,
  onPause,
  onResume,
  onReset,
}) => {
  const { colors } = useTheme();

  const getStatusColor = () => {
    switch (timer.status) {
      case 'running':
        return colors.accentPrimary;
      case 'paused':
        return colors.textSecondary;
      case 'completed':
        return colors.success || colors.accentPrimary;
      default:
        return colors.textSecondary;
    }
  };

  const getControlButtons = () => {
    const buttons = [];

    if (timer.status === 'idle' || timer.status === 'completed') {
      buttons.push(
        <TouchableOpacity
          key="start"
          onPress={onStart}
          style={[styles.controlButton, { backgroundColor: colors.accentPrimary }]}
          accessibilityLabel="Start timer"
          accessibilityHint="Start the cooking timer"
        >
          <Ionicons name="play" size={16} color={colors.background} />
        </TouchableOpacity>
      );
    } else if (timer.status === 'running') {
      buttons.push(
        <TouchableOpacity
          key="pause"
          onPress={onPause}
          style={[styles.controlButton, { backgroundColor: colors.textSecondary }]}
          accessibilityLabel="Pause timer"
          accessibilityHint="Pause the cooking timer"
        >
          <Ionicons name="pause" size={16} color={colors.background} />
        </TouchableOpacity>
      );
    } else if (timer.status === 'paused') {
      buttons.push(
        <TouchableOpacity
          key="resume"
          onPress={onResume}
          style={[styles.controlButton, { backgroundColor: colors.accentPrimary }]}
          accessibilityLabel="Resume timer"
          accessibilityHint="Resume the cooking timer"
        >
          <Ionicons name="play" size={16} color={colors.background} />
        </TouchableOpacity>
      );
    }

    // Reset button (always available for existing timers)
    buttons.push(
      <TouchableOpacity
        key="reset"
        onPress={onReset}
        style={[styles.controlButton, { backgroundColor: colors.backgroundSecondary }]}
        accessibilityLabel="Reset timer"
        accessibilityHint="Reset timer to initial duration"
      >
        <Ionicons name="refresh" size={16} color={colors.text} />
      </TouchableOpacity>
    );

    return buttons;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.backgroundSecondary }]}>
      {/* Timer Header */}
      <View style={styles.header}>
        <View style={styles.timerInfo}>
          <Ionicons
            name="time-outline"
            size={20}
            color={getStatusColor()}
            style={styles.timerIcon}
          />
          <Text size="base" weight="semibold" style={{ color: colors.text }}>
            {timer.label}
          </Text>
        </View>

        {/* Status Indicator */}
        <View style={styles.statusContainer}>
          <Text size="sm" style={{ color: getStatusColor() }}>
            {timer.status === 'running' && 'Running'}
            {timer.status === 'paused' && 'Paused'}
            {timer.status === 'completed' && 'Complete'}
            {timer.status === 'idle' && 'Ready'}
          </Text>
        </View>
      </View>

      {/* Timer Display */}
      <View style={styles.timerDisplay}>
        <Text
          size="xl"
          weight="bold"
          style={{
            color: getStatusColor(),
            fontVariant: ['tabular-nums'], // Monospace numbers for consistent width
          }}
        >
          {formatTimerTime(remainingMs)}
        </Text>
      </View>

      {/* Control Buttons */}
      <View style={styles.controls}>
        {getControlButtons()}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: recipeTokens.radius.md,
    padding: recipeTokens.spacing.md,
    marginVertical: recipeTokens.spacing.sm,
    borderWidth: 1,
    borderColor: 'transparent', // Will be overridden by theme
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: recipeTokens.spacing.sm,
  },
  timerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  timerIcon: {
    marginRight: recipeTokens.spacing.sm,
  },
  statusContainer: {
    alignItems: 'flex-end',
  },
  timerDisplay: {
    alignItems: 'center',
    marginVertical: recipeTokens.spacing.sm,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: recipeTokens.spacing.sm,
  },
  controlButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

