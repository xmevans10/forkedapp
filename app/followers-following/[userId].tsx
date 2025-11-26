import { useState, useEffect } from 'react';
import { View, TouchableOpacity, RefreshControl, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, router } from 'expo-router';
import { Text, Avatar, Button, EmptyState } from '@components/base';
import { useTheme } from '@contexts';
import { useAuthStore, useSocialStore } from '@stores';
import { getFollowers, getFollowing } from '@services/social';
import { Ionicons } from '@expo/vector-icons';

type TabType = 'followers' | 'following';

interface FollowUser {
  id: string;
  username: string;
  display_name: string;
  avatar_url?: string;
  bio?: string;
}

export default function FollowersFollowingScreen() {
  const { userId, tab } = useLocalSearchParams<{ userId: string; tab?: string }>();
  const { colors } = useTheme();
  const { user: currentUser } = useAuthStore();
  const { isFollowingUser, follow, unfollow, isLoadingFollow } = useSocialStore();

  const [activeTab, setActiveTab] = useState<TabType>((tab as TabType) || 'followers');
  const [followers, setFollowers] = useState<FollowUser[]>([]);
  const [following, setFollowing] = useState<FollowUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    fetchData(true);
  }, [userId, activeTab]);

  const fetchData = async (reset: boolean = false) => {
    if (!userId) return;

    setIsLoading(true);
    const currentOffset = reset ? 0 : offset;

    try {
      if (activeTab === 'followers') {
        const { data, error } = await getFollowers(userId, 20, currentOffset);

        if (error) {
          Alert.alert('Error', 'Failed to load followers');
          setIsLoading(false);
          return;
        }

        if (data) {
          const users = data.data.map((item: any) => ({
            id: item.users?.id || item.follower_id,
            username: item.users?.username || '',
            display_name: item.users?.display_name || '',
            avatar_url: item.users?.avatar_url,
            bio: item.users?.bio,
          }));

          setFollowers(reset ? users : [...followers, ...users]);
          setHasMore(data.hasMore);
          setOffset(reset ? 20 : offset + 20);
        }
      } else {
        const { data, error } = await getFollowing(userId, 20, currentOffset);

        if (error) {
          Alert.alert('Error', 'Failed to load following');
          setIsLoading(false);
          return;
        }

        if (data) {
          const users = data.data.map((item: any) => ({
            id: item.users?.id || item.following_id,
            username: item.users?.username || '',
            display_name: item.users?.display_name || '',
            avatar_url: item.users?.avatar_url,
            bio: item.users?.bio,
          }));

          setFollowing(reset ? users : [...following, ...users]);
          setHasMore(data.hasMore);
          setOffset(reset ? 20 : offset + 20);
        }
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to load data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData(true);
    setRefreshing(false);
  };

  const handleFollowToggle = async (targetUserId: string) => {
    try {
      if (isFollowingUser(targetUserId)) {
        await unfollow(targetUserId);
      } else {
        await follow(targetUserId);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to update follow status');
    }
  };

  const handleUserPress = (username: string) => {
    router.push(`/user/${username}`);
  };

  const renderUserItem = ({ item }: { item: FollowUser }) => {
    const isCurrentUser = currentUser?.id === item.id;
    const isFollowing = isFollowingUser(item.id);
    const isFollowLoading = isLoadingFollow[item.id] || false;

    return (
      <TouchableOpacity
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingVertical: 12,
          paddingHorizontal: 20,
          backgroundColor: colors.background,
        }}
        onPress={() => handleUserPress(item.username)}
      >
        <Avatar
          size="md"
          uri={item.avatar_url}
          fallbackText={item.display_name || item.username}
        />

        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text size="sm" weight="bold" style={{ color: colors.text }}>
            {item.display_name || item.username}
          </Text>
          <Text size="xs" style={{ color: colors.textSecondary }}>
            @{item.username}
          </Text>
          {item.bio && (
            <Text
              size="xs"
              style={{ color: colors.textSecondary, marginTop: 2 }}
              numberOfLines={1}
            >
              {item.bio}
            </Text>
          )}
        </View>

        {!isCurrentUser && (
          <Button
            onPress={() => handleFollowToggle(item.id)}
            variant={isFollowing ? 'ghost' : 'primary'}
            size="sm"
            loading={isFollowLoading}
            disabled={isFollowLoading}
            style={{ marginLeft: 12 }}
          >
            {isFollowing ? 'following' : 'follow'}
          </Button>
        )}
      </TouchableOpacity>
    );
  };

  const renderFooter = () => {
    if (isLoading) {
      return (
        <View style={{ paddingVertical: 20, alignItems: 'center' }}>
          <ActivityIndicator size="small" color={colors.accentPrimary} />
        </View>
      );
    }

    if (!hasMore) {
      return null;
    }

    return (
      <TouchableOpacity
        style={{
          paddingVertical: 12,
          alignItems: 'center',
          borderRadius: 8,
          backgroundColor: colors.backgroundSecondary,
        }}
        onPress={() => fetchData(false)}
      >
        <Text size="sm" weight="semibold" style={{ color: colors.text }}>
          load more
        </Text>
      </TouchableOpacity>
    );
  };

  const currentList = activeTab === 'followers' ? followers : following;
  const totalCount = activeTab === 'followers' ? followers.length : following.length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
        <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 16 }}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text size="lg" weight="bold" style={{ color: colors.text }}>
          {activeTab === 'followers' ? `followers (${totalCount})` : `following (${totalCount})`}
        </Text>
      </View>

      {/* Tab Switcher */}
      <View style={{ flexDirection: 'row', paddingHorizontal: 20, marginBottom: 16 }}>
        <TouchableOpacity
          style={{
            flex: 1,
            paddingVertical: 12,
            alignItems: 'center',
            backgroundColor: activeTab === 'followers' ? colors.accentPrimary : colors.backgroundSecondary,
            borderRadius: 8,
            marginRight: 8,
          }}
          onPress={() => setActiveTab('followers')}
        >
          <Text
            size="sm"
            weight="bold"
            style={{
              color: activeTab === 'followers' ? '#FFFFFF' : colors.textSecondary,
            }}
          >
            followers
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={{
            flex: 1,
            paddingVertical: 12,
            alignItems: 'center',
            backgroundColor: activeTab === 'following' ? colors.accentPrimary : colors.backgroundSecondary,
            borderRadius: 8,
            marginLeft: 8,
          }}
          onPress={() => setActiveTab('following')}
        >
          <Text
            size="sm"
            weight="bold"
            style={{
              color: activeTab === 'following' ? '#FFFFFF' : colors.textSecondary,
            }}
          >
            following
          </Text>
        </TouchableOpacity>
      </View>

      {/* User List */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.accentPrimary} />
        }
        showsVerticalScrollIndicator={false}
      >
        {currentList.length === 0 && !isLoading ? (
          <EmptyState
            icon={Ionicons}
            title={activeTab === 'followers' ? 'no followers yet' : 'not following anyone yet'}
            description={
              activeTab === 'followers'
                ? 'when people follow this user, they will appear here.'
                : 'when this user follows people, they will appear here.'
            }
          />
        ) : (
          <View style={{ paddingHorizontal: 20, paddingBottom: 32 }}>
            {currentList.map((item, index) => (
              <View key={`${activeTab}-${item.id || index}`} style={{ marginBottom: 16 }}>
                {renderUserItem({ item })}
              </View>
            ))}
            {renderFooter()}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
