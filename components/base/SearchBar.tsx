import React, { useRef } from 'react';
import { View, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@contexts';

export interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  onClear: () => void;
  onSubmitEditing?: () => void;
  placeholder?: string;
  isLoading?: boolean;
  autoFocus?: boolean;
  noMargin?: boolean;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChangeText,
  onClear,
  onSubmitEditing,
  placeholder = 'Search...',
  isLoading = false,
  autoFocus = false,
  noMargin = false,
}) => {
  const { colors } = useTheme();
  const inputRef = useRef<TextInput>(null);

  const handleClear = () => {
    onClear();
    inputRef.current?.focus();
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.backgroundSecondary,
        opacity: 0.7,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderWidth: 1,
        borderColor: colors.border,
        marginHorizontal: noMargin ? 0 : 24,
        marginBottom: noMargin ? 0 : 16,
      }}
    >
      {/* Search Icon */}
      <Ionicons 
        name="search" 
        size={20} 
        color={colors.textSecondary} 
        style={{ marginRight: 12 }}
      />

      {/* Text Input */}
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        style={{
          flex: 1,
          fontSize: 16,
          color: colors.text,
          paddingVertical: 0, // Remove default padding
          textAlign: 'left',
        }}
        autoFocus={autoFocus}
        returnKeyType="search"
        clearButtonMode="never" // We'll handle clear ourselves
        autoCorrect={false}
        autoCapitalize="none"
      />

      {/* Clear Button or Loading Indicator */}
      {isLoading ? (
        <ActivityIndicator 
          size="small" 
          color={colors.accentPrimary} 
          style={{ marginLeft: 8 }}
        />
      ) : value.length > 0 ? (
        <TouchableOpacity
          onPress={handleClear}
          style={{
            marginLeft: 8,
            padding: 4,
          }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons 
            name="close-circle" 
            size={20} 
            color={colors.textSecondary} 
          />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};
