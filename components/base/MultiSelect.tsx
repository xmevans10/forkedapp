import { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, Modal, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { useTheme } from '@contexts';

export interface MultiSelectOption {
  id: string;
  label: string;
  description?: string;
}

interface MultiSelectProps {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  options: MultiSelectOption[];
  placeholder?: string;
  maxSelections?: number;
}

export function MultiSelect({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select options',
  maxSelections,
}: MultiSelectProps) {
  const { colors } = useTheme();
  const [showModal, setShowModal] = useState(false);
  const [tempValue, setTempValue] = useState<string[]>(value);

  const handleOpen = () => {
    setTempValue(value);
    setShowModal(true);
  };

  const handleToggle = (optionId: string) => {
    const hasSelectionLimit = typeof maxSelections === 'number';
    if (tempValue.includes(optionId)) {
      setTempValue(tempValue.filter(id => id !== optionId));
    } else {
      if (hasSelectionLimit && tempValue.length >= (maxSelections as number)) {
        return;
      }
      setTempValue([...tempValue, optionId]);
    }
  };

  const handleApply = () => {
    onChange(tempValue);
    setShowModal(false);
  };

  const handleCancel = () => {
    setTempValue(value);
    setShowModal(false);
  };

  const handleClearAll = () => {
    setTempValue([]);
  };

  const handleSelectAll = () => {
    if (typeof maxSelections === 'number' && options.length > maxSelections) {
      setTempValue(options.slice(0, maxSelections).map(o => o.id));
    } else {
      setTempValue(options.map(o => o.id));
    }
  };

  const selectedOptions = options.filter(opt => value.includes(opt.id));
  const displayText = selectedOptions.length > 0
    ? selectedOptions.length === 1
      ? selectedOptions[0].label
      : `${selectedOptions.length} selected`
    : placeholder;

  return (
    <View>
      <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
        {label}
      </Text>

      <TouchableOpacity
        onPress={handleOpen}
        style={[styles.trigger, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}
      >
        <Text
          size="base"
          style={{ color: value.length > 0 ? colors.text : colors.textSecondary, flex: 1 }}
          numberOfLines={1}
        >
          {displayText}
        </Text>
        <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
      </TouchableOpacity>

      {/* Selected tags display */}
      {selectedOptions.length > 0 && (
        <View style={styles.tagsContainer}>
          {selectedOptions.map(option => (
            <View
              key={option.id}
              style={[styles.tag, { backgroundColor: colors.accentPrimary + '20', borderColor: colors.accentPrimary }]}
            >
              <Text size="xs" weight="medium" style={{ color: colors.accentPrimary }}>
                {option.label}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Selection Modal */}
      <Modal
        visible={showModal}
        transparent
        animationType="slide"
        onRequestClose={handleCancel}
      >
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.modalBackdrop} onPress={handleCancel} />

          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text size="lg" weight="semibold" style={{ color: colors.text }}>
                {label}
              </Text>
              <TouchableOpacity onPress={handleCancel}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            {/* Quick Actions */}
            <View style={[styles.quickActions, { borderBottomColor: colors.border }]}>
              <TouchableOpacity onPress={handleSelectAll}>
                <Text size="sm" weight="medium" style={{ color: colors.accentPrimary }}>
                  Select All
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleClearAll}>
                <Text size="sm" weight="medium" style={{ color: colors.textSecondary }}>
                  Clear All
                </Text>
              </TouchableOpacity>
            </View>

            {/* Options List */}
            <ScrollView style={styles.optionsList} showsVerticalScrollIndicator={false}>
              {options.map((option, index) => {
                const isSelected = tempValue.includes(option.id);
                const isDisabled =
                  !isSelected &&
                  typeof maxSelections === 'number' &&
                  tempValue.length >= maxSelections;

                return (
                  <TouchableOpacity
                    key={option.id}
                    onPress={() => handleToggle(option.id)}
                    disabled={isDisabled}
                    style={[
                      styles.option,
                      { borderBottomColor: colors.border },
                      index < options.length - 1 && { borderBottomWidth: 1 },
                      isSelected && { backgroundColor: colors.accentPrimary + '10' },
                    ]}
                  >
                    <View style={styles.optionContent}>
                      <View style={{ flex: 1 }}>
                        <Text
                          size="base"
                          weight={isSelected ? 'semibold' : 'regular'}
                          style={{ color: isDisabled ? colors.textSecondary : colors.text }}
                        >
                          {option.label}
                        </Text>
                        {option.description && (
                          <Text size="xs" style={{ color: colors.textSecondary, marginTop: 2 }}>
                            {option.description}
                          </Text>
                        )}
                      </View>
                      <Checkbox
                        checked={isSelected}
                        onToggle={() => handleToggle(option.id)}
                        disabled={isDisabled}
                      />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Footer with counts and actions */}
            <View style={[styles.footer, { borderTopColor: colors.border }]}>
              <Text size="sm" style={{ color: colors.textSecondary }}>
                {tempValue.length} selected
                {typeof maxSelections === 'number' ? ` (max ${maxSelections})` : ''}
              </Text>
              <View style={styles.footerButtons}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Button variant="secondary" size="sm" onPress={handleCancel}>
                    Cancel
                  </Button>
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Button variant="primary" size="sm" onPress={handleApply}>
                    Apply
                  </Button>
                </View>
              </View>
            </View>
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
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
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
  },
  quickActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  optionsList: {
    maxHeight: 400,
  },
  option: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  footerButtons: {
    flexDirection: 'row',
    marginTop: 12,
  },
});






