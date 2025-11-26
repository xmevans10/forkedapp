import { useState } from 'react';
import {
  TextInput,
  TextInputProps,
  View,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { useTheme } from '@contexts';

export type InputVariant = 'text' | 'email' | 'password';

export interface InputProps extends Omit<TextInputProps, 'style'> {
  /** Input label */
  label?: string;
  /** Error message to display */
  error?: string;
  /** Disabled state */
  disabled?: boolean;
  /** Input variant */
  variant?: InputVariant;
  /** Custom className for NativeWind */
  className?: string;
  /** Custom style */
  style?: any;
}

export const Input = ({
  label,
  error,
  disabled = false,
  variant = 'text',
  className = '',
  style,
  value,
  placeholder,
  ...props
}: InputProps) => {
  const { colors } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = variant === 'password';
  const hasError = !!error;

  // Determine border color
  const getBorderColor = () => {
    if (hasError) return colors.error;
    if (isFocused) return colors.accentPrimary;
    return colors.border;
  };

  // Determine background color
  const getBackgroundColor = () => {
    if (disabled) return colors.backgroundSecondary;
    return colors.card;
  };

  const inputStyle = [
    styles.input,
    {
      backgroundColor: getBackgroundColor(),
      borderColor: getBorderColor(),
      color: disabled ? colors.textTertiary : colors.text,
    },
    style,
  ];

  const keyboardType = variant === 'email' ? 'email-address' : 'default';
  const autoCapitalize = variant === 'email' ? 'none' : 'sentences';

  return (
    <View className={className}>
      {/* Label */}
      {label && (
        <Text
          size="sm"
          weight="medium"
          className="mb-2"
          style={{ color: hasError ? colors.error : colors.text }}
        >
          {label}
        </Text>
      )}

      {/* Input Container */}
      <View style={[inputStyle, styles.inputContainer]}>
        <TextInput
          {...props}
          value={value}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          editable={!disabled}
          onFocus={(e) => {
            setIsFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            props.onBlur?.(e);
          }}
          secureTextEntry={isPassword && !showPassword}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          style={[
            styles.textInput,
            { color: disabled ? colors.textTertiary : colors.text },
          ]}
        />

        {/* Password Toggle */}
        {isPassword && (
          <TouchableOpacity
            onPress={() => setShowPassword(!showPassword)}
            style={styles.passwordToggle}
            disabled={disabled}
          >
            {showPassword ? (
              <Ionicons name="eye-off" size={20} color={colors.textSecondary} />
            ) : (
              <Ionicons name="eye" size={20} color={colors.textSecondary} />
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Error Message */}
      {error && (
        <Text size="xs" className="mt-1" style={{ color: colors.error }}>
          {error}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'DMSans_400Regular',
  },
  passwordToggle: {
    padding: 8,
    marginLeft: 8,
  },
});

