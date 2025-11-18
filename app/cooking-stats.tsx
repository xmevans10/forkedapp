import React, { useState, useMemo } from 'react';
import { View, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@components/base';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRecipeStore } from '@stores';
import { cookingStatsSelector } from '@stores/selectors/cookingModeSelectors';
import { useCookingHistory } from '@hooks/useCookingHistory';
import { formatTimeAgo, formatDuration } from '@utils/formatting';

const { width } = Dimensions.get('window');

export default function CookingStatsScreen() {
  const { colors } = useTheme();
  const cookingStats = useRecipeStore(cookingStatsSelector);
  const { groupedHistory, recipeInfo } = useCookingHistory();

  const handleBack = () => {
    router.back();
  };

  // Calculate advanced stats
  const advancedStats = useMemo(() => {
    const history = cookingStats ? [] : []; // We'll use the groupedHistory from the hook

    // For now, let's use basic stats from the selector
    // In a full implementation, we'd aggregate from completionHistory
    const totalRecipes = cookingStats?.totalCookedRecipes || 0;
    const currentStreak = cookingStats?.currentStreak || 0;
    const lastCookedAt = cookingStats?.lastCookedAt;

    // Mock additional stats for now - in real implementation would calculate from completionHistory
    const totalCookingTime = 0; // Sum of all completion durations
    const averageCookingTime = totalRecipes > 0 ? Math.round(totalCookingTime / totalRecipes) : 0;
    const longestStreak = currentStreak; // Would calculate from history
    const favoriteRecipes = []; // Would find most cooked recipes

    return {
      totalRecipes,
      currentStreak,
      longestStreak,
      lastCookedAt,
      totalCookingTime,
      averageCookingTime,
      favoriteRecipes,
    };
  }, [cookingStats]);

  const StatCard = ({ title, value, subtitle, icon }: {
    title: string;
    value: string | number;
    subtitle?: string;
    icon: string;
  }) => (
    <View style={{
      backgroundColor: colors.backgroundSecondary,
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <Ionicons name={icon as any} size={20} color={colors.accentPrimary} />
        <Text size="sm" weight="medium" style={{ color: colors.textSecondary, marginLeft: 8 }}>
          {title}
        </Text>
      </View>
      <Text size="xl" weight="bold" style={{ color: colors.text, marginBottom: 4 }}>
        {value}
      </Text>
      {subtitle && (
        <Text size="xs" style={{ color: colors.textSecondary }}>
          {subtitle}
        </Text>
      )}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={{ flex: 1 }}>
        {/* Header */}
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 16,
          paddingBottom: 16,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          backgroundColor: colors.background,
        }}>
          <TouchableOpacity onPress={handleBack} style={{ marginRight: 16 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="bold" style={{ color: colors.text, flex: 1 }}>
            Cooking Stats
          </Text>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20 }}
        >
          {/* Overview Stats */}
          <View style={{ marginBottom: 24 }}>
            <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 16 }}>
              Overview
            </Text>

            <StatCard
              title="Total Recipes Cooked"
              value={advancedStats.totalRecipes}
              subtitle="Recipes completed"
              icon="restaurant-outline"
            />

            <StatCard
              title="Current Streak"
              value={advancedStats.currentStreak}
              subtitle="Consecutive days cooking"
              icon="flame-outline"
            />

            <StatCard
              title="Longest Streak"
              value={advancedStats.longestStreak}
              subtitle="Best consecutive streak"
              icon="trophy-outline"
            />

            <StatCard
              title="Last Cooked"
              value={advancedStats.lastCookedAt ? formatTimeAgo(advancedStats.lastCookedAt) : 'Never'}
              subtitle="Most recent cooking session"
              icon="time-outline"
            />
          </View>

          {/* Time Stats */}
          <View style={{ marginBottom: 24 }}>
            <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 16 }}>
              Time & Efficiency
            </Text>

            <StatCard
              title="Total Cooking Time"
              value={formatDuration(advancedStats.totalCookingTime)}
              subtitle="Time spent cooking"
              icon="timer-outline"
            />

            <StatCard
              title="Average Cooking Time"
              value={formatDuration(advancedStats.averageCookingTime)}
              subtitle="Per recipe"
              icon="bar-chart-outline"
            />
          </View>

          {/* Recent Activity */}
          <View style={{ marginBottom: 24 }}>
            <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 16 }}>
              Recent Activity
            </Text>

            {groupedHistory.size > 0 ? (
              Array.from(groupedHistory.entries()).slice(0, 7).map(([dateKey, items]) => (
                <View key={dateKey} style={{
                  backgroundColor: colors.backgroundSecondary,
                  borderRadius: 8,
                  padding: 12,
                  marginBottom: 8,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}>
                  <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 4 }}>
                    {new Date(dateKey + 'T00:00:00').toLocaleDateString('en-US', {
                      weekday: 'long',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </Text>
                  <Text size="xs" style={{ color: colors.textSecondary }}>
                    {items.length} recipe{items.length !== 1 ? 's' : ''} cooked
                  </Text>
                </View>
              ))
            ) : (
              <View style={{
                backgroundColor: colors.backgroundSecondary,
                borderRadius: 8,
                padding: 20,
                alignItems: 'center',
                borderWidth: 1,
                borderColor: colors.border,
              }}>
                <Ionicons name="restaurant-outline" size={32} color={colors.textSecondary} style={{ marginBottom: 8 }} />
                <Text size="sm" style={{ color: colors.textSecondary, textAlign: 'center' }}>
                  No cooking history yet. Start cooking to see your stats!
                </Text>
              </View>
            )}
          </View>

          {/* Achievement Section */}
          <View style={{ marginBottom: 24 }}>
            <Text size="lg" weight="bold" style={{ color: colors.text, marginBottom: 16 }}>
              Achievements
            </Text>

            <View style={{
              backgroundColor: colors.backgroundSecondary,
              borderRadius: 12,
              padding: 16,
              borderWidth: 1,
              borderColor: colors.border,
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                <Ionicons name="medal-outline" size={20} color={colors.accentPrimary} />
                <Text size="sm" weight="medium" style={{ color: colors.text, marginLeft: 8 }}>
                  Cooking Beginner
                </Text>
              </View>
              <Text size="xs" style={{ color: colors.textSecondary }}>
                Cooked your first recipe! Keep going to unlock more achievements.
              </Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}


