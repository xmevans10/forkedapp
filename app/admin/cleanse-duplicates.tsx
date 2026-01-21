/**
 * Recipe Duplicate Cleansing Screen
 * Navigate to this screen to analyze and cleanse duplicate recipes
 */

import { useState } from 'react';
import { Alert, View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTheme } from '@contexts';
import { analyzeDuplicates, cleanseDuplicateRecipes } from '@utils/cleanseDuplicates';
import { useDevAccess } from '@hooks';

export default function CleanseDuplicatesScreen() {
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<any>(null);
    const [threshold, setThreshold] = useState(0.85);
    const router = useRouter();
    const { colors } = useTheme();
    const hasDevAccess = useDevAccess();

    // Gate access - show fallback if no dev access
    if (!hasDevAccess) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="arrow-back" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.title, { color: colors.text }]}>Recipe Duplicate Cleansing</Text>
                </View>
                <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
                    <Text style={[styles.title, { color: colors.text, marginBottom: 12, textAlign: 'center' }]}>
                        Access Denied
                    </Text>
                    <Text style={[styles.subtitle, { color: colors.textSecondary, textAlign: 'center' }]}>
                        This screen is only available to authorized developers.
                    </Text>
                </View>
            </SafeAreaView>
        );
    }

    const handleAnalyze = async () => {
        setLoading(true);
        setResult(null);
        try {
            const analysisResult = await analyzeDuplicates(threshold);
            setResult(analysisResult);
        } catch (error) {
            console.error('Analysis failed:', error);
            setResult({ error: String(error) });
        } finally {
            setLoading(false);
        }
    };

    const performCleanse = async () => {
        setLoading(true);
        try {
            const cleanseResult = await cleanseDuplicateRecipes(threshold, false);
            setResult(cleanseResult);
            Alert.alert('Duplicates removed', `Successfully deleted ${cleanseResult.recipesDeleted} duplicate recipes!`);
        } catch (error) {
            console.error('Cleanse failed:', error);
            const message = error instanceof Error ? error.message : String(error);
            Alert.alert('Cleanse failed', message);
        } finally {
            setLoading(false);
        }
    };

    const handleCleanse = () => {
        if (!result || result.recipesDeleted === 0) {
            Alert.alert('Run analysis first', 'Please run analysis first to see what will be deleted.');
            return;
        }

        Alert.alert(
            'Delete duplicate recipes?',
            `This will permanently delete ${result.recipesDeleted} duplicate recipes. Are you sure?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: () => {
                        void performCleanse();
                    },
                },
            ],
            { cancelable: true }
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.title, { color: colors.text }]}>Recipe Duplicate Cleansing</Text>
                    <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                        Find and remove duplicate recipes based on title similarity
                    </Text>
                </View>
            </View>
            <ScrollView style={styles.content}>

            <View style={styles.controls}>
                <View style={styles.thresholdContainer}>
                    <Text style={styles.label}>Similarity Threshold: {(threshold * 100).toFixed(0)}%</Text>
                    <View style={styles.thresholdButtons}>
                        <TouchableOpacity
                            style={[styles.thresholdButton, threshold === 0.75 && styles.thresholdButtonActive]}
                            onPress={() => setThreshold(0.75)}
                        >
                            <Text style={styles.thresholdButtonText}>75%</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.thresholdButton, threshold === 0.85 && styles.thresholdButtonActive]}
                            onPress={() => setThreshold(0.85)}
                        >
                            <Text style={styles.thresholdButtonText}>85%</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.thresholdButton, threshold === 0.95 && styles.thresholdButtonActive]}
                            onPress={() => setThreshold(0.95)}
                        >
                            <Text style={styles.thresholdButtonText}>95%</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                <TouchableOpacity
                    style={[styles.button, styles.analyzeButton, loading && styles.buttonDisabled]}
                    onPress={handleAnalyze}
                    disabled={loading}
                >
                    {loading ? (
                        <ActivityIndicator color="#fff" />
                    ) : (
                        <Text style={styles.buttonText}>Analyze Duplicates</Text>
                    )}
                </TouchableOpacity>

                {result && result.recipesDeleted > 0 && (
                    <TouchableOpacity
                        style={[styles.button, styles.cleanseButton, loading && styles.buttonDisabled]}
                        onPress={handleCleanse}
                        disabled={loading}
                    >
                        <Text style={styles.buttonText}>Delete {result.recipesDeleted} Duplicates</Text>
                    </TouchableOpacity>
                )}
            </View>

            {result && (
                <View style={styles.results}>
                    <Text style={styles.resultsTitle}>Results</Text>

                    {result.error ? (
                        <Text style={styles.error}>Error: {result.error}</Text>
                    ) : (
                        <>
                            <View style={styles.stat}>
                                <Text style={styles.statLabel}>Total Recipes:</Text>
                                <Text style={styles.statValue}>{result.totalRecipes}</Text>
                            </View>
                            <View style={styles.stat}>
                                <Text style={styles.statLabel}>Duplicate Groups:</Text>
                                <Text style={styles.statValue}>{result.duplicateGroups}</Text>
                            </View>
                            <View style={styles.stat}>
                                <Text style={styles.statLabel}>Recipes to Delete:</Text>
                                <Text style={[styles.statValue, styles.deleteCount]}>{result.recipesDeleted}</Text>
                            </View>
                            <View style={styles.stat}>
                                <Text style={styles.statLabel}>Recipes to Keep:</Text>
                                <Text style={[styles.statValue, styles.keepCount]}>{result.recipesKept}</Text>
                            </View>

                            {result.groups && result.groups.length > 0 && (
                                <View style={styles.groups}>
                                    <Text style={styles.groupsTitle}>Duplicate Groups:</Text>
                                    {result.groups.map((group: any, index: number) => (
                                        <View key={index} style={styles.group}>
                                            <Text style={styles.groupTitle}>Group {index + 1}</Text>
                                            <Text style={styles.keepRecipe}>
                                                ✓ KEEP: {group.representative.title}
                                            </Text>
                                            {group.duplicates.map((dup: any) => (
                                                <Text key={dup.id} style={styles.deleteRecipe}>
                                                    ✗ DELETE: {dup.title}
                                                </Text>
                                            ))}
                                        </View>
                                    ))}
                                </View>
                            )}
                        </>
                    )}
                </View>
            )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#e0e0e0',
    },
    backButton: {
        padding: 4,
        marginRight: 12,
    },
    content: {
        flex: 1,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 14,
        color: '#666',
    },
    controls: {
        padding: 20,
    },
    thresholdContainer: {
        marginBottom: 20,
    },
    label: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 12,
    },
    thresholdButtons: {
        flexDirection: 'row',
        gap: 12,
    },
    thresholdButton: {
        flex: 1,
        padding: 12,
        backgroundColor: '#e0e0e0',
        borderRadius: 8,
        alignItems: 'center',
    },
    thresholdButtonActive: {
        backgroundColor: '#4CAF50',
    },
    thresholdButtonText: {
        fontSize: 14,
        fontWeight: '600',
    },
    button: {
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
        marginBottom: 12,
    },
    analyzeButton: {
        backgroundColor: '#2196F3',
    },
    cleanseButton: {
        backgroundColor: '#f44336',
    },
    buttonDisabled: {
        opacity: 0.5,
    },
    buttonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    results: {
        margin: 20,
        padding: 20,
        backgroundColor: '#fff',
        borderRadius: 8,
    },
    resultsTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 16,
    },
    error: {
        color: '#f44336',
        fontSize: 14,
    },
    stat: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    statLabel: {
        fontSize: 16,
        color: '#666',
    },
    statValue: {
        fontSize: 16,
        fontWeight: '600',
    },
    deleteCount: {
        color: '#f44336',
    },
    keepCount: {
        color: '#4CAF50',
    },
    groups: {
        marginTop: 20,
    },
    groupsTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 12,
    },
    group: {
        marginBottom: 16,
        padding: 12,
        backgroundColor: '#f9f9f9',
        borderRadius: 8,
    },
    groupTitle: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 8,
        color: '#666',
    },
    keepRecipe: {
        fontSize: 14,
        color: '#4CAF50',
        marginBottom: 4,
    },
    deleteRecipe: {
        fontSize: 14,
        color: '#f44336',
        marginBottom: 4,
    },
});
