import { View, TouchableOpacity, ScrollView, Animated } from 'react-native';
import { useRef, useEffect } from 'react';
import { Text } from '@components/base';
import { useTheme } from '@contexts';

export type ProfileSection = 'recipes' | 'likes' | 'saved' | 'comments' | 'remixes';

interface ProfileSectionsProps {
  activeSection: ProfileSection;
  onSectionChange: (section: ProfileSection) => void;
}

const SECTIONS: { id: ProfileSection; label: string }[] = [
  { id: 'recipes', label: 'recipes' },
  { id: 'likes', label: 'likes' },
  { id: 'saved', label: 'saved' },
  { id: 'comments', label: 'comments' },
  { id: 'remixes', label: 'remixes' },
];

export function ProfileSections({
  activeSection,
  onSectionChange,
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
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border, marginTop: -4 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        style={{ flexDirection: 'row' }}
        contentContainerStyle={{ paddingHorizontal: 16 }}
      >
        {SECTIONS.map((section) => (
          <TouchableOpacity
            key={section.id}
            onPress={() => onSectionChange(section.id)}
            style={{
              paddingVertical: 14,
              paddingHorizontal: 2,
              alignItems: 'center',
              justifyContent: 'center',
              borderBottomWidth: activeSection === section.id ? 4 : 0,
              borderBottomColor: activeSection === section.id ? colors.accentPrimary : 'transparent',
              minHeight: 48,
              marginRight: 24,
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeSection === section.id }}
            accessibilityLabel={`${section.label}, tab`}
          >
            <Animated.View style={{ opacity: activeSection === section.id ? 1 : 0.5 }}>
              <Text
                size="sm"
                weight={activeSection === section.id ? 'semibold' : 'medium'}
                style={{
                  color: activeSection === section.id ? colors.text : colors.textSecondary,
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
