import React, { useState, useCallback, useEffect } from 'react';
import { View, Modal, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Text, SearchBar } from '@components/base';
import { useTheme } from '@contexts';
import { debounce } from '@services/search';
import { useRouter } from 'expo-router';
import { logTelemetry } from '@utils/telemetry';

export interface SearchModalProps {
  isVisible: boolean;
  onClose: () => void;
  placeholder?: string;
  searchType: 'feed' | 'cookbook';
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isVisible,
  onClose,
  placeholder = 'Search...',
  searchType,
}) => {
  const { colors } = useTheme();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');

  // Log modal open event
  useEffect(() => {
    if (isVisible) {
      logTelemetry('search_modal_opened', { searchType });
    }
  }, [isVisible, searchType]);

  const handleSearchSubmit = useCallback(() => {
    if (searchQuery.trim()) {
      // Log search submission
      logTelemetry('search_submitted', { 
        query: searchQuery.trim(), 
        type: searchType,
        query_length: searchQuery.trim().length
      });

      // Navigate to search results page with query
      router.push({
        pathname: '/searchresults',
        params: {
          query: searchQuery.trim(),
          type: searchType,
        },
      });
      // Close modal and clear search
      setSearchQuery('');
      onClose();
    }
  }, [searchQuery, searchType, router, onClose]);

  const handleClose = () => {
    setSearchQuery('');
    logTelemetry('search_modal_closed', { 
      searchType, 
      had_query: searchQuery.trim().length > 0 
    });
    onClose();
  };

  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
  };

  const handleSearchClear = () => {
    setSearchQuery('');
  };

  return (
    <Modal
      visible={isVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <SafeAreaView 
        style={[styles.container, { backgroundColor: colors.background }]}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text size="lg" weight="semibold" style={[styles.headerText, { color: colors.text }]}>
            Search {searchType === 'feed' ? 'Recipes' : 'Cookbook'}
          </Text>
          
          <TouchableOpacity
            onPress={handleClose}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="close search"
            style={styles.closeButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            testID="search-modal-close-button"
          >
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBarContainer}>
          <SearchBar
            value={searchQuery}
            onChangeText={handleSearchChange}
            onClear={handleSearchClear}
            placeholder={placeholder}
            autoFocus={true}
          />
        </View>

        {/* Search Button */}
        <View style={styles.searchButtonContainer}>
          <TouchableOpacity
            onPress={handleSearchSubmit}
            disabled={!searchQuery.trim()}
            style={[
              styles.searchButton,
              {
                backgroundColor: searchQuery.trim() ? colors.accentPrimary : colors.backgroundSecondary,
                opacity: searchQuery.trim() ? 1 : 0.5,
              },
            ]}
            activeOpacity={0.7}
          >
            <Text
              size="base"
              weight="semibold"
              style={[
                styles.searchButtonText,
                {
                  color: searchQuery.trim() ? colors.white : colors.textSecondary,
                },
              ]}
            >
              Search
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search Tips */}
        <View style={styles.tipsContainer}>
          <Text size="sm" weight="medium" style={[styles.tipsTitle, { color: colors.text }]}>
            Search Tips:
          </Text>
          <View style={styles.tipsList}>
            <Text size="sm" style={[styles.tipText, { color: colors.textSecondary }]}>
              • Try recipe names, ingredients, or cuisines
            </Text>
            <Text size="sm" style={[styles.tipText, { color: colors.textSecondary }]}>
              • Use keywords like "chicken", "pasta", or "vegan"
            </Text>
            <Text size="sm" style={[styles.tipText, { color: colors.textSecondary }]}>
              • Search by cooking style like "Italian" or "Asian"
            </Text>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  headerText: {
    flex: 1,
  },
  closeButton: {
    padding: 8,
  },
  searchBarContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  searchButtonContainer: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  searchButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  searchButtonText: {
    // Text color set inline based on state
  },
  tipsContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  tipsTitle: {
    marginBottom: 12,
  },
  tipsList: {
    gap: 8,
  },
  tipText: {
    // Color set inline based on theme
  },
});
