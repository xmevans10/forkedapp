import { View, TouchableOpacity, ScrollView, Animated } from 'react-native';
import { useRef, useEffect } from 'react';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

export type ProfileSection = 'recipes' | 'likes' | 'saved' | 'comments' | 'forks';

interface ProfileSectionsProps {
  activeSection: ProfileSection;
  onSectionChange: (section: ProfileSection) => void;
  onActivityPress?: () => void;
}

const SECTIONS: { id: ProfileSection; label: string }[] = [
  { id: 'recipes', label: 'recipes' },
  { id: 'likes', label: 'likes' },
  { id: 'saved', label: 'saved' },
  { id: 'comments', label: 'comments' },
  { id: 'forks', label: 'forks' },
];

export function ProfileSections({
  activeSection,
  onSectionChange,
  onActivityPress,
}: ProfileSectionsProps) {
  const { colors } = useTheme();
  const indicatorOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(indicatorOpacity, {
      toValue: 1,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [activeSection, indicatorOpacity]);

  return (
    <View style={{ 
      borderBottomWidth: 1, 
      borderBottomColor: `${colors.border}80`, // Reduced opacity for subtle divider
      backgroundColor: colors.background,
      paddingTop: 8,
    }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        style={{ flexDirection: 'row' }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 0 }}
      >
        {/* Recipes tab */}
        {SECTIONS.filter(s => s.id === 'recipes').map((section) => (
          <TouchableOpacity
            key={section.id}
            onPress={() => onSectionChange(section.id)}
            style={{
              height: 44,
              paddingHorizontal: 4,
              alignItems: 'center',
              justifyContent: 'center',
              borderBottomWidth: activeSection === section.id ? 2 : 0,
              borderBottomColor: activeSection === section.id ? colors.brandPrimaryDark : 'transparent',
              marginRight: 32,
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSection === section.id }}
            accessibilityLabel={`${section.label}, tab`}
          >
            <Animated.View style={{ 
              opacity: activeSection === section.id ? 1 : 0.65,
            }}>
              <Text
                size="sm"
                weight={activeSection === section.id ? 'semibold' : 'medium'}
                style={{
                  color: activeSection === section.id ? colors.brandPrimaryDark : colors.textSecondary,
                }}
              >
                {section.label}
              </Text>
            </Animated.View>
          </TouchableOpacity>
        ))}

        {/* Activity tab - special case that navigates to standalone screen */}
        {onActivityPress && (
          <TouchableOpacity
            onPress={onActivityPress}
            style={{
              height: 44,
              paddingHorizontal: 4,
              alignItems: 'center',
              justifyContent: 'center',
              borderBottomWidth: 0,
              marginRight: 32,
            }}
            accessibilityRole="tab"
            accessibilityLabel="activity, tab"
          >
            <Text
              size="sm"
              weight="medium"
              style={{
                color: colors.textSecondary,
                opacity: 0.65,
              }}
            >
              activity
            </Text>
          </TouchableOpacity>
        )}

        {/* Remaining tabs */}
        {SECTIONS.filter(s => s.id !== 'recipes').map((section) => (
          <TouchableOpacity
            key={section.id}
            onPress={() => onSectionChange(section.id)}
            style={{
              height: 44,
              paddingHorizontal: 4,
              alignItems: 'center',
              justifyContent: 'center',
              borderBottomWidth: activeSection === section.id ? 2 : 0,
              borderBottomColor: activeSection === section.id ? colors.brandPrimaryDark : 'transparent',
              marginRight: 32,
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSection === section.id }}
            accessibilityLabel={`${section.label}, tab`}
          >
            <Animated.View style={{ 
              opacity: activeSection === section.id ? 1 : 0.65,
            }}>
              <Text
                size="sm"
                weight={activeSection === section.id ? 'semibold' : 'medium'}
                style={{
                  color: activeSection === section.id ? colors.brandPrimaryDark : colors.textSecondary,
                }}
              >
                {section.label}
              </Text>
            </Animated.View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}
