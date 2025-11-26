import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface CreateHeaderProps {
  onCancel: () => void;
  disabled?: boolean;
  colors: {
    divider: string;
    text: string;
  };
}

export function CreateHeader({ onCancel, disabled = false, colors }: CreateHeaderProps) {
  return (
    <View style={[styles.header, { borderBottomColor: colors.divider }]}>
      <TouchableOpacity onPress={onCancel} disabled={disabled} style={styles.cancelButton}>
        <Ionicons name="close" size={24} color={colors.text} />
      </TouchableOpacity>
      <View style={styles.spacer} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  cancelButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: {
    width: 36,
    height: 36,
  },
});


