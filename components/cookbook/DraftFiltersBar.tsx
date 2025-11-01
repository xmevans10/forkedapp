import { useState } from 'react';
import { View, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { Text, MultiSelect, ComboBox, Button, SearchBar } from '@components/base';
import { useTheme } from '@contexts';
import { spacing } from '@constants';
import { DIETARY_TAGS, CUISINE_STYLES, RecipeDifficulty } from '@types';
import type { MultiSelectOption, ComboBoxOption } from '@components/base';

export interface DraftFilters {
  searchQuery: string;
  dietaryTags: string[];
  difficulty: RecipeDifficulty[];
  style: string[];
  sortBy: 'created' | 'modified' | 'title' | 'difficulty' | 'prepTime' | 'cookTime';
  sortOrder: 'asc' | 'desc';
}

interface DraftFiltersBarProps {
  filters: DraftFilters;
  onFiltersChange: (filters: DraftFilters) => void;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  totalCount: number;
  filteredCount: number;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
}

export function DraftFiltersBar({
  filters,
  onFiltersChange,
  isExpanded,
  onToggleExpanded,
  totalCount,
  filteredCount,
  searchQuery,
  onSearchChange,
}: DraftFiltersBarProps) {
  const { colors } = useTheme();

  const dietaryOptions: MultiSelectOption[] = DIETARY_TAGS.map(tag => ({
    id: tag,
    label: tag.charAt(0).toUpperCase() + tag.slice(1),
  }));

  const difficultyOptions: MultiSelectOption[] = [
    { id: 'easy', label: 'Easy' },
    { id: 'medium', label: 'Intermediate' },
    { id: 'hard', label: 'Advanced' },
  ];

  const styleOptions: MultiSelectOption[] = CUISINE_STYLES.map(style => ({
    id: style,
    label: style.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
  }));

  const sortOptions: ComboBoxOption[] = [
    { id: 'created', name: 'Date Created' },
    { id: 'modified', name: 'Date Modified' },
    { id: 'title', name: 'Title' },
    { id: 'difficulty', name: 'Difficulty' },
    { id: 'prepTime', name: 'Prep Time' },
    { id: 'cookTime', name: 'Cook Time' },
  ];

  const handleClearFilters = () => {
    onFiltersChange({
      searchQuery: '',
      dietaryTags: [],
      difficulty: [],
      style: [],
      sortBy: 'created',
      sortOrder: 'desc',
    });
  };

  const hasActiveFilters = 
    filters.dietaryTags.length > 0 ||
    filters.difficulty.length > 0 ||
    filters.style.length > 0;

  const animatedStyle = useAnimatedStyle(() => {
    return {
      maxHeight: withSpring(isExpanded ? 500 : 0),
      opacity: withSpring(isExpanded ? 1 : 0),
    };
  });

  const hasFiltersOrSearch = hasActiveFilters || (searchQuery && searchQuery.trim().length > 0);
  const isFiltered = filteredCount < totalCount && hasFiltersOrSearch;

  return (
    <View style={styles.container}>
      {/* Filters Panel - Only show when expanded, no toggle bar needed as it's in unified toolbar */}
      {isExpanded && (
        <Animated.View style={[styles.filtersPanel, animatedStyle, { backgroundColor: colors.backgroundSecondary }]}>
          <ScrollView
            style={styles.filtersScroll}
            contentContainerStyle={styles.filtersContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Search Bar inside filters */}
            {onSearchChange && (
              <View style={styles.searchBarContainer}>
                <SearchBar
                  value={searchQuery || ''}
                  onChangeText={onSearchChange}
                  onClear={() => onSearchChange('')}
                  placeholder="Search drafts..."
                  noMargin
                />
              </View>
            )}

            {/* Filter Count Info - Only show when filtered */}
            {isFiltered && (
              <View style={[styles.filterInfo, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
                <Text size="sm" style={{ color: colors.text }}>
                  showing {filteredCount} of {totalCount} drafts
                </Text>
              </View>
            )}
          {/* Sort Options */}
          <View style={styles.filterRow}>
            <ComboBox
              label="Sort By"
              value={filters.sortBy}
              onChange={(value) =>
                onFiltersChange({ ...filters, sortBy: value as DraftFilters['sortBy'] })
              }
              presets={sortOptions}
              allowCustom={false}
            />
          </View>

          {/* Sort Order */}
          <View style={styles.filterRow}>
            <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 8 }}>
              Sort Order
            </Text>
            <View style={styles.sortOrderButtons}>
              <TouchableOpacity
                onPress={() => onFiltersChange({ ...filters, sortOrder: 'asc' })}
                style={[
                  styles.sortOrderButton,
                  {
                    backgroundColor: filters.sortOrder === 'asc' ? colors.accentPrimary : colors.backgroundSecondary,
                    borderColor: filters.sortOrder === 'asc' ? colors.accentPrimary : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="arrow-up"
                  size={16}
                  color={filters.sortOrder === 'asc' ? colors.background : colors.text}
                />
                <Text
                  size="sm"
                  weight="medium"
                  style={{
                    color: filters.sortOrder === 'asc' ? colors.background : colors.text,
                    marginLeft: 6,
                  }}
                >
                  Ascending
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => onFiltersChange({ ...filters, sortOrder: 'desc' })}
                style={[
                  styles.sortOrderButton,
                  {
                    backgroundColor: filters.sortOrder === 'desc' ? colors.accentPrimary : colors.backgroundSecondary,
                    borderColor: filters.sortOrder === 'desc' ? colors.accentPrimary : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name="arrow-down"
                  size={16}
                  color={filters.sortOrder === 'desc' ? colors.background : colors.text}
                />
                <Text
                  size="sm"
                  weight="medium"
                  style={{
                    color: filters.sortOrder === 'desc' ? colors.background : colors.text,
                    marginLeft: 6,
                  }}
                >
                  Descending
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Dietary Tags Filter */}
          <View style={styles.filterRow}>
            <MultiSelect
              label="Dietary Tags"
              value={filters.dietaryTags}
              onChange={(value) => onFiltersChange({ ...filters, dietaryTags: value })}
              options={dietaryOptions}
              placeholder="Select dietary tags"
            />
          </View>

          {/* Difficulty Filter */}
          <View style={styles.filterRow}>
            <MultiSelect
              label="Difficulty"
              value={filters.difficulty}
              onChange={(value) => onFiltersChange({ ...filters, difficulty: value as RecipeDifficulty[] })}
              options={difficultyOptions}
              placeholder="Select difficulty"
            />
          </View>

          {/* Style Filter */}
          <View style={styles.filterRow}>
            <MultiSelect
              label="Cuisine Style"
              value={filters.style}
              onChange={(value) => onFiltersChange({ ...filters, style: value })}
              options={styleOptions}
              placeholder="Select cuisine styles"
            />
          </View>

          {/* Clear All Filters */}
          {hasActiveFilters && (
            <View style={styles.clearFiltersContainer}>
              <Button variant="secondary" size="sm" onPress={handleClearFilters}>
                Clear All Filters
              </Button>
            </View>
          )}
        </ScrollView>
      </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.xs,
  },
  toggleBar: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
    marginHorizontal: spacing.md,
  },
  toggleContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toggleRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filtersPanel: {
    overflow: 'hidden',
  },
  filtersScroll: {
    maxHeight: 500,
  },
  filtersContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md + spacing.xs,
    paddingBottom: spacing.sm,
  },
  searchBarContainer: {
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  filterRow: {
    marginBottom: spacing.md,
  },
  filterInfo: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
    borderRadius: 8,
    marginBottom: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  sortOrderButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  sortOrderButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    minHeight: 36,
  },
  clearFiltersContainer: {
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
});

