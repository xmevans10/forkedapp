import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { Text, Avatar } from '@components/base';
import { useTheme } from '@contexts';
import { searchUsersByUsername } from '@services/user';
import type { User } from '@types';

export interface MentionAutocompleteProps {
  /** Search query (text after @) */
  query: string;
  /** Whether the autocomplete is visible */
  visible: boolean;
  /** Callback when user is selected */
  onSelect: (username: string) => void;
  /** Position styling */
  style?: any;
}

export const MentionAutocomplete: React.FC<MentionAutocompleteProps> = ({
  query,
  visible,
  onSelect,
  style,
}) => {
  const { colors } = useTheme();
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!visible || !query.trim()) {
      setUsers([]);
      return;
    }

    const searchUsers = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await searchUsersByUsername(query, 10);
        if (!error && data) {
          setUsers(data);
        }
      } catch (err) {
        console.error('Error searching users:', err);
      } finally {
        setIsLoading(false);
      }
    };

    const debounceTimer = setTimeout(searchUsers, 300);
    return () => clearTimeout(debounceTimer);
  }, [query, visible]);

  if (!visible || !query.trim()) {
    return null;
  }

  const handleSelectUser = (username: string) => {
    onSelect(username);
    setUsers([]);
  };

  const renderUserItem = ({ item }: { item: User }) => (
    <TouchableOpacity
      onPress={() => handleSelectUser(item.username)}
      style={[styles.userItem, { borderBottomColor: colors.border }]}
    >
      <Avatar
        uri={item.avatar_url}
        fallbackText={item.display_name || item.username}
        size="sm"
      />
      <View style={styles.userInfo}>
        <Text size="sm" weight="semibold" style={{ color: colors.text }}>
          {item.display_name || item.username}
        </Text>
        <Text size="xs" style={{ color: colors.textTertiary }}>
          @{item.username}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          maxHeight: 200,
        },
        style,
      ]}
    >
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.accentPrimary} />
        </View>
      ) : users.length > 0 ? (
        <FlatList
          data={users}
          renderItem={renderUserItem}
          keyExtractor={(item) => item.id}
          scrollEnabled={true}
          nestedScrollEnabled={true}
        />
      ) : (
        <View style={styles.emptyContainer}>
          <Text size="xs" style={{ color: colors.textTertiary }}>
            No users found
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
    marginTop: 4,
  },
  loadingContainer: {
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
  },
  userInfo: {
    flex: 1,
  },
});

