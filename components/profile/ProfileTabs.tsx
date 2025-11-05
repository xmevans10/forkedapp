import { View, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

type ProfileTab = 'recipes' | 'liked';

interface ProfileTabsProps {
  activeTab: ProfileTab;
  onTabChange: (tab: ProfileTab) => void;
  onGridChange?: (view: 'grid') => void;
  onLikedChange?: (view: 'liked') => void;
}

export function ProfileTabs({
  activeTab,
  onTabChange,
  onGridChange,
  onLikedChange,
}: ProfileTabsProps) {
  const { colors } = useTheme();

  const handleRecipesPress = () => {
    onTabChange('recipes');
    onGridChange?.('grid');
  };

  const handleLikedPress = () => {
    onTabChange('liked');
    onLikedChange?.('liked');
  };

  return (
    <View
      style={{
        flexDirection: 'row',
        paddingHorizontal: 20,
        marginBottom: 8,
        height: 44,
        alignItems: 'center',
      }}
    >
      <TouchableOpacity
        style={{
          flex: 1,
          height: 44,
          alignItems: 'center',
          justifyContent: 'center',
          borderBottomWidth: activeTab === 'recipes' ? 2 : 0,
          borderBottomColor: activeTab === 'recipes' ? colors.brandPrimaryDark : 'transparent',
        }}
        onPress={handleRecipesPress}
        accessibilityRole="tab"
        accessibilityState={{ selected: activeTab === 'recipes' }}
        accessibilityLabel="my recipes, tab 1 of 2"
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons
            name="grid-outline"
            size={20}
            color={activeTab === 'recipes' ? colors.brandPrimaryDark : colors.textSecondary}
          />
          <Text
            size="xs"
            weight="medium"
            style={{
              color: activeTab === 'recipes' ? colors.brandPrimaryDark : colors.textSecondary,
            }}
          >
            my recipes
          </Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={{
          flex: 1,
          height: 44,
          alignItems: 'center',
          justifyContent: 'center',
          borderBottomWidth: activeTab === 'liked' ? 2 : 0,
          borderBottomColor: activeTab === 'liked' ? colors.brandPrimaryDark : 'transparent',
        }}
        onPress={handleLikedPress}
        accessibilityRole="tab"
        accessibilityState={{ selected: activeTab === 'liked' }}
        accessibilityLabel="liked, tab 2 of 2"
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons
            name="heart-outline"
            size={20}
            color={activeTab === 'liked' ? colors.brandPrimaryDark : colors.textSecondary}
          />
          <Text
            size="xs"
            weight="medium"
            style={{
              color: activeTab === 'liked' ? colors.brandPrimaryDark : colors.textSecondary,
            }}
          >
            liked
          </Text>
        </View>
      </TouchableOpacity>
    </View>
  );
}






