import React, { useState } from 'react';
import { View, SectionList, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, EmptyState, BannerNotification } from '@components/base';
import { HistoryItem } from '@components/cooking-history';
import { useTheme } from '@contexts';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useUserCookingHistory } from '@hooks/useUserCookingHistory';
import type { FilterOption } from '@hooks/useCookingHistory';
import type { CompletionHistoryItem } from '@stores/recipe/slices/cookingModeSlice';
import { getUserByUsername } from '@services/user';

export default function UserCookingHistoryScreen() {
    const { username } = useLocalSearchParams<{ username: string }>();
    const { colors } = useTheme();
    const [userId, setUserId] = useState<string | undefined>();

    React.useEffect(() => {
        const fetchUserId = async () => {
            if (username) {
                const { data } = await getUserByUsername(username);
                if (data) {
                    setUserId(data.id);
                }
            }
        };
        fetchUserId();
    }, [username]);

    const {
        groupedHistory,
        groupedHistoryArray,
        recipeInfo,
        isLoadingRemote,
        filter,
        setFilter,
        hasHistory,
        hasMoreRemote,
        loadMoreRemoteHistory,
        remoteError,
    } = useUserCookingHistory(userId);

    const handleBack = () => {
        router.back();
    };

    const filterOptions: Array<{ key: FilterOption; label: string }> = [
        { key: 'all', label: 'All' },
        { key: '7', label: '7 days' },
        { key: '30', label: '30 days' },
        { key: '90', label: '90 days' },
    ];

    // Retry banner state
    const [showRetryBanner, setShowRetryBanner] = useState(false);

    // Show retry banner when remote error occurs
    React.useEffect(() => {
        if (remoteError) {
            setShowRetryBanner(true);
        }
    }, [remoteError]);

    const hasFilteredHistory = groupedHistory.size > 0;
    const sections = groupedHistoryArray.map(({ dateKey, items }) => ({
        title: dateKey,
        data: items,
        dateKey,
    }));

    // SectionList render functions
    const formatDateHeader = (dateKey: string): string => {
        const date = new Date(dateKey + 'T00:00:00');
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        // Reset hours to compare dates only
        const dateOnly = new Date(date);
        dateOnly.setHours(0, 0, 0, 0);
        const todayOnly = new Date(today);
        todayOnly.setHours(0, 0, 0, 0);
        const yesterdayOnly = new Date(yesterday);
        yesterdayOnly.setHours(0, 0, 0, 0);

        if (dateOnly.getTime() === todayOnly.getTime()) {
            return 'Today';
        } else if (dateOnly.getTime() === yesterdayOnly.getTime()) {
            return 'Yesterday';
        } else {
            return date.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
            });
        }
    };

    const renderSectionHeader = ({ section }: { section: { dateKey: string; data: CompletionHistoryItem[] } }) => (
        <View style={{
            backgroundColor: colors.background,
            paddingVertical: 8,
            paddingBottom: 12,
            zIndex: 10,
            borderBottomWidth: 1,
            borderBottomColor: colors.border + '20',
        }}>
            <Text
                size="sm"
                weight="bold"
                style={{
                    color: colors.textSecondary,
                    textTransform: 'uppercase',
                    letterSpacing: 0.5,
                }}
            >
                {formatDateHeader(section.dateKey)}
            </Text>
        </View>
    );

    const renderItem = ({ item }: { item: CompletionHistoryItem }) => (
        <HistoryItem item={item} recipeInfo={recipeInfo.get(item.recipeId)} />
    );

    const renderListFooter = () => {
        if (!hasMoreRemote && !isLoadingRemote) return null;

        return (
            <View style={{ padding: 20, alignItems: 'center' }}>
                {isLoadingRemote ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Ionicons name="cloud-download" size={16} color={colors.textSecondary} style={{ marginRight: 8 }} />
                        <Text size="sm" style={{ color: colors.textSecondary }}>
                            loading more...
                        </Text>
                    </View>
                ) : hasMoreRemote ? (
                    <TouchableOpacity
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingVertical: 12,
                            paddingHorizontal: 16,
                            backgroundColor: colors.brandPrimaryDark,
                            borderRadius: 8,
                        }}
                        onPress={loadMoreRemoteHistory}
                    >
                        <Ionicons name="cloud-download" size={16} color={colors.background} style={{ marginRight: 8 }} />
                        <Text size="sm" weight="semibold" style={{ color: colors.background }}>
                            load more
                        </Text>
                    </TouchableOpacity>
                ) : null}
            </View>
        );
    };

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
            {/* Retry Banner */}
            <BannerNotification
                message={`Failed to load history: ${remoteError}`}
                type="error"
                visible={showRetryBanner}
                onDismiss={() => setShowRetryBanner(false)}
            />

            <View style={{ flex: 1 }}>
                {/* Header */}
                <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
                    <TouchableOpacity onPress={handleBack} style={{ marginRight: 16 }}>
                        <Ionicons name="arrow-back" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <Text size="lg" weight="bold" style={{ color: colors.text, flex: 1 }}>
                        @{username}'s cooking history
                    </Text>
                    {isLoadingRemote && (
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            <ActivityIndicator size="small" color={colors.textSecondary} style={{ marginRight: 4 }} />
                        </View>
                    )}
                </View>

                {/* Filter Buttons */}
                <View style={{ flexDirection: 'row', paddingHorizontal: 20, marginBottom: 16 }}>
                    {filterOptions.map(({ key, label }) => (
                        <TouchableOpacity
                            key={key}
                            onPress={() => setFilter(key)}
                            style={{
                                paddingHorizontal: 16,
                                paddingVertical: 8,
                                marginRight: 8,
                                borderRadius: 20,
                                backgroundColor: filter === key ? colors.brandPrimaryDark : colors.backgroundSecondary,
                            }}
                        >
                            <Text
                                size="sm"
                                weight="semibold"
                                style={{
                                    color: filter === key ? colors.background : colors.text,
                                }}
                            >
                                {label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Content */}
                {hasHistory && hasFilteredHistory ? (
                    <SectionList
                        sections={sections}
                        renderSectionHeader={renderSectionHeader}
                        renderItem={renderItem}
                        keyExtractor={(item) => item.historyId}
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
                        onEndReached={loadMoreRemoteHistory}
                        onEndReachedThreshold={0.5}
                        ListFooterComponent={renderListFooter}
                        stickySectionHeadersEnabled={false}
                    />
                ) : (
                    <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
                        <View style={{ paddingHorizontal: 20 }}>
                            {hasHistory && !hasFilteredHistory ? (
                                <EmptyState
                                    icon="filter-outline"
                                    title="no history in this period"
                                    description="try selecting a different time range"
                                />
                            ) : (
                                <EmptyState
                                    icon="restaurant-outline"
                                    title="no cooking history yet"
                                    description="completed recipes will appear here"
                                />
                            )}
                        </View>
                    </ScrollView>
                )}

            </View>
        </SafeAreaView>
    );
}
