import { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Modal, TextInput as RNTextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { Input } from './Input';
import { useTheme } from '@contexts';

export interface ComboBoxOption {
  id: string;
  name: string;
  description?: string;
}

interface ComboBoxProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  presets: ComboBoxOption[];
  placeholder?: string;
  allowCustom?: boolean;
  customLabel?: string;
}

export function ComboBox({
  label,
  value,
  onChange,
  presets,
  placeholder = 'Select an option',
  allowCustom = true,
  customLabel = 'Other (custom)',
}: ComboBoxProps) {
  const { colors } = useTheme();
  const [showPicker, setShowPicker] = useState(false);
  const [isCustom, setIsCustom] = useState(false);
  const [customValue, setCustomValue] = useState('');

  // Check if current value is a preset or custom
  const isPresetValue = presets.some(preset => preset.id === value);
  const selectedPreset = presets.find(preset => preset.id === value);
  const displayValue = isPresetValue && selectedPreset ? selectedPreset.name : value || placeholder;

  const handleSelectPreset = (presetId: string) => {
    onChange(presetId);
    setIsCustom(false);
    setShowPicker(false);
  };

  const handleSelectCustom = () => {
    setIsCustom(true);
    setCustomValue(value && !isPresetValue ? value : '');
  };

  const handleSaveCustom = () => {
    if (customValue.trim()) {
      onChange(customValue.trim());
      setShowPicker(false);
      setIsCustom(false);
    }
  };

  const handleCancel = () => {
    setShowPicker(false);
    setIsCustom(false);
    setCustomValue('');
  };

  return (
    <View>
      <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
        {label}
      </Text>
      
      <TouchableOpacity
        onPress={() => setShowPicker(true)}
        style={[styles.trigger, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}
      >
        <Text size="base" style={{ color: value ? colors.text : colors.textSecondary, flex: 1 }}>
          {displayValue}
        </Text>
        <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
      </TouchableOpacity>

      {/* Picker Modal */}
      <Modal
        visible={showPicker}
        transparent
        animationType="slide"
        onRequestClose={handleCancel}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalBackdrop} onPress={handleCancel} />
          
          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text size="lg" weight="semibold" style={{ color: colors.text }}>
                {label}
              </Text>
              <TouchableOpacity onPress={handleCancel}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Content */}
            {!isCustom ? (
              <View style={styles.optionsList}>
                {/* Preset Options */}
                {presets.map((preset, index) => (
                  <TouchableOpacity
                    key={preset.id}
                    onPress={() => handleSelectPreset(preset.id)}
                    style={[
                      styles.option,
                      { borderBottomColor: colors.border },
                      index < presets.length - (allowCustom ? 0 : 1) && { borderBottomWidth: 1 },
                      value === preset.id && { backgroundColor: colors.accentPrimary + '20' }
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        size="base"
                        weight={value === preset.id ? 'semibold' : 'regular'}
                        style={{ color: value === preset.id ? colors.accentPrimary : colors.text }}
                      >
                        {preset.name}
                      </Text>
                      {preset.description && (
                        <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
                          {preset.description}
                        </Text>
                      )}
                    </View>
                    {value === preset.id && (
                      <Ionicons name="checkmark" size={24} color={colors.accentPrimary} />
                    )}
                  </TouchableOpacity>
                ))}

                {/* Custom Option */}
                {allowCustom && (
                  <TouchableOpacity
                    onPress={handleSelectCustom}
                    style={[
                      styles.option,
                      !isPresetValue && value && { backgroundColor: colors.accentPrimary + '20' }
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text
                        size="base"
                        weight={!isPresetValue && value ? 'semibold' : 'regular'}
                        style={{ color: !isPresetValue && value ? colors.accentPrimary : colors.text }}
                      >
                        {customLabel}
                      </Text>
                      {!isPresetValue && value && (
                        <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
                          Current: {value}
                        </Text>
                      )}
                    </View>
                    <Ionicons name="create-outline" size={24} color={colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </View>
            ) : (
              <View style={styles.customInput}>
                <Text size="sm" style={{ color: colors.textSecondary, marginBottom: 12 }}>
                  Enter a custom value:
                </Text>
                <RNTextInput
                  value={customValue}
                  onChangeText={setCustomValue}
                  placeholder="Type your custom value"
                  placeholderTextColor={colors.textSecondary}
                  style={[
                    styles.textInput,
                    {
                      backgroundColor: colors.backgroundSecondary,
                      borderColor: colors.border,
                      color: colors.text,
                    }
                  ]}
                  maxLength={50}
                  autoFocus
                />
                
                <View style={styles.customButtons}>
                  <TouchableOpacity
                    onPress={() => setIsCustom(false)}
                    style={[styles.button, { backgroundColor: colors.backgroundSecondary }]}
                  >
                    <Text size="base" weight="medium" style={{ color: colors.text }}>
                      Back
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveCustom}
                    style={[styles.button, { backgroundColor: colors.accentPrimary }]}
                    disabled={!customValue.trim()}
                  >
                    <Text size="base" weight="medium" style={{ color: colors.background }}>
                      Save
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    paddingBottom: 34,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5E5',
  },
  optionsList: {
    paddingVertical: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  customInput: {
    padding: 20,
  },
  textInput: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    fontSize: 16,
    marginBottom: 16,
  },
  customButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
