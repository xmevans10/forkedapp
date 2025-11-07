import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

interface RecipeMetadataProps {
  prepTime?: number;
  cookTime?: number;
  servings?: number;
}

export function RecipeMetadata({
  prepTime = 0,
  cookTime = 0,
  servings = 4,
}: RecipeMetadataProps) {
  const { colors } = useTheme();

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 24,
        marginBottom: 16,
        marginTop: 16,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 20 }}>
        <Ionicons name="time-outline" size={20} color={colors.accentPrimary} />
        <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
          Prep: {prepTime}m
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 20 }}>
        <Ionicons name="flame-outline" size={20} color={colors.accentPrimary} />
        <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
          Cook: {cookTime}m
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Ionicons name="people-outline" size={20} color={colors.accentPrimary} />
        <Text size="sm" style={{ color: colors.text, marginLeft: 4 }}>
          {servings} servings
        </Text>
      </View>
    </View>
  );
}







