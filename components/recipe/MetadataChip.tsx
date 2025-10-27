import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { recipeTokens } from '@constants/recipeTokens';

interface MetadataChipProps {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress?: () => void;
  variant?: 'default' | 'primary';
}

export const MetadataChip: React.FC<MetadataChipProps> = ({
  icon,
  label,
  onPress,
  variant = 'default',
}) => {
  const { colors } = useTheme();
  
  const backgroundColor = variant === 'primary' 
    ? recipeTokens.color.primary 
    : recipeTokens.color.surfaceMuted;
  
  const textColor = variant === 'primary' 
    ? recipeTokens.color.surface 
    : recipeTokens.color.text;
  
  const iconColor = variant === 'primary' 
    ? recipeTokens.color.surface 
    : recipeTokens.color.subtext;

  const ChipContent = (
    <View style={[styles.chip, { backgroundColor }]}>
      <Ionicons name={icon} size={18} color={iconColor} />
      <Text 
        size="sm" 
        style={[styles.label, { color: textColor }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {ChipContent}
      </TouchableOpacity>
    );
  }

  return ChipContent;
};

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: recipeTokens.spacing.sm,
    paddingVertical: recipeTokens.spacing.xs,
    borderRadius: recipeTokens.radius.sm,
    gap: recipeTokens.spacing.xs,
  },
  label: {
    fontWeight: '500',
  },
});
