import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

export const EmptyTrending: React.FC = () => {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.cardBackground }]}>
      <Text size="xl" style={{ marginBottom: 8, textAlign: 'center' }}>
        🍴
      </Text>
      <Text size="base" style={{ color: colors.textSecondary, textAlign: 'center' }}>
        No trending recipes yet — be the first to create!
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
});

