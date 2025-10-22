import React, { useState, useCallback, useEffect } from 'react';
import { View, Modal, TouchableOpacity, Keyboard } from 'react-native';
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
    console.log('[SearchModal] Close button tapped, calling onClose');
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
      presentationStyle="fullScreen"
      onRequestClose={handleClose}
    >
      <SafeAreaView 
        style={{ flex: 1, backgroundColor: colors.background }}
        edges={['top']}
      >
        {/* Header */}
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 20,
          paddingVertical: 16,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
        }}>
          <Text size="lg" weight="semibold" style={{ color: colors.text }}>
            Search {searchType === 'feed' ? 'Recipes' : 'Cookbook'}
          </Text>
          
          <TouchableOpacity
            onPress={handleClose}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Close search"
            style={{
              padding: 8,
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            testID="search-modal-close-button"
          >
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        <View style={{ paddingHorizontal: 20, paddingVertical: 16 }}>
          <SearchBar
            value={searchQuery}
            onChangeText={handleSearchChange}
            onClear={handleSearchClear}
            placeholder={placeholder}
            autoFocus={true}
          />
        </View>

        {/* Search Button */}
        <View style={{ paddingHorizontal: 20, paddingBottom: 20 }}>
          <TouchableOpacity
            onPress={handleSearchSubmit}
            disabled={!searchQuery.trim()}
            style={{
              backgroundColor: searchQuery.trim() ? colors.accentPrimary : colors.backgroundSecondary,
              paddingVertical: 16,
              borderRadius: 12,
              alignItems: 'center',
              opacity: searchQuery.trim() ? 1 : 0.5,
            }}
            activeOpacity={0.7}
          >
            <Text
              size="base"
              weight="semibold"
              style={{
                color: searchQuery.trim() ? colors.white : colors.textSecondary,
              }}
            >
              Search
            </Text>
          </TouchableOpacity>
        </View>

        {/* Search Tips */}
        <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
          <Text size="sm" weight="medium" style={{ color: colors.text, marginBottom: 12 }}>
            Search Tips:
          </Text>
          <View style={{ gap: 8 }}>
            <Text size="sm" style={{ color: colors.textSecondary }}>
              • Try recipe names, ingredients, or cuisines
            </Text>
            <Text size="sm" style={{ color: colors.textSecondary }}>
              • Use keywords like "chicken", "pasta", or "vegan"
            </Text>
            <Text size="sm" style={{ color: colors.textSecondary }}>
              • Search by cooking style like "Italian" or "Asian"
            </Text>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
};
