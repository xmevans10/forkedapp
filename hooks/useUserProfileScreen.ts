import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Animated } from 'react-native';
import { getUserByUsername, getUserStats, getUserRecipes, getUserLikedRecipes, getUserSavedRecipes, getUserCommentedRecipes, getUserForkedRecipes, getUserCookingStats, type UserStats } from '@services/user';
import { useAuthStore, useSocialStore } from '@stores';
import type { User } from '@types';
import type { ProfileSection } from '@components/profile';

interface UseUserProfileScreenReturn {
  profileUser: User | null;
  stats: UserStats | null;
  recipes: any[];
  isLoading: boolean;
  error: string | null;
  isViewingOwnProfile: boolean;
  isBioExpanded: boolean;
  setIsBioExpanded: (expanded: boolean) => void;
  refreshing: boolean;
  handleRefresh: () => Promise<void>;
  activeSection: ProfileSection;
  setActiveSection: (section: ProfileSection) => void;
  sectionItems: any[];
  recipesScale: Animated.Value;
  followersScale: Animated.Value;
  followingScale: Animated.Value;
  handleStatPressIn: (scaleAnim: Animated.Value) => void;
  handleStatPressOut: (scaleAnim: Animated.Value) => void;
  isFollowing: boolean;
  isFollowLoading: boolean;
  handleFollowToggle: () => Promise<void>;
  cookingStats: {
    totalCookedRecipes: number;
    currentStreak: number;
    lastCookedAt: number | null;
    hasHistory: boolean;
  } | null;
  refreshSection: (section: ProfileSection) => Promise<void>;
}

export function useUserProfileScreen(username?: string): UseUserProfileScreenReturn {
  const { user: currentUser } = useAuthStore();
  const { isFollowingUser, follow, unfollow, isLoadingFollow } = useSocialStore();

  // Compute isViewingOwnProfile early
  const isViewingOwnProfile = currentUser?.username === username;

  // STATE
  const [profileUser, setProfileUser] = useState<User | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [recipes, setRecipes] = useState<any[]>([]);
  const [likedRecipes, setLikedRecipes] = useState<any[]>([]);
  const [savedRecipes, setSavedRecipes] = useState<any[]>([]);
  const [commentedRecipes, setCommentedRecipes] = useState<any[]>([]);
  const [remixedRecipes, setRemixedRecipes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [isBioExpanded, setIsBioExpanded] = useState(false);
  const [activeSection, setActiveSection] = useState<ProfileSection>('recipes');
  const [cookingStats, setCookingStats] = useState<{
    totalCookedRecipes: number;
    currentStreak: number;
    lastCookedAt: number | null;
    hasHistory: boolean;
  } | null>(null);

  // Animation refs
  const recipesScale = useRef(new Animated.Value(1)).current;
  const followersScale = useRef(new Animated.Value(1)).current;
  const followingScale = useRef(new Animated.Value(1)).current;

  // Refs to track if sections have been loaded
  const likedRecipesLoadedRef = useRef(false);
  const savedRecipesLoadedRef = useRef(false);
  const commentedRecipesLoadedRef = useRef(false);
  const remixedRecipesLoadedRef = useRef(false);

  // Derived state
  const isFollowing = profileUser?.id ? isFollowingUser(profileUser.id) : false;
  const isFollowLoading = profileUser?.id ? isLoadingFollow[profileUser.id] || false : false;

  // SIDE EFFECTS
  const fetchUserData = useCallback(async () => {
    if (!username) {
      setError('Invalid username');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Get user by username
      const { data: user, error: userError } = await getUserByUsername(username);

      if (userError || !user) {
        setError('User not found');
        setIsLoading(false);
        return;
      }

      setProfileUser(user);

      // Get user stats
      const { data: userStats } = await getUserStats(user.id);
      if (userStats) {
        setStats(userStats);
      }

      // Get user recipes
      const { data: recipesData } = await getUserRecipes(user.id, 20, 0);
      if (recipesData && recipesData.data) {
        setRecipes(recipesData.data);
      }

      // Get cooking stats
      const { data: cookingStatsData } = await getUserCookingStats(user.id);
      if (cookingStatsData) {
        setCookingStats(cookingStatsData);
      }

      setIsLoading(false);
    } catch (err) {
      setError('Failed to load profile');
      setIsLoading(false);
    }
  }, [username]);

  // Lazy load section data when section changes
  const loadSectionData = useCallback(async (section: ProfileSection, userId: string, forceRefresh: boolean = false) => {
    switch (section) {
      case 'likes': {
        // Allow refresh if viewing own profile or if forced
        const shouldLoad = !likedRecipesLoadedRef.current || (forceRefresh && isViewingOwnProfile);
        if (shouldLoad) {
          likedRecipesLoadedRef.current = true;
          try {
            console.log('[useUserProfileScreen] Fetching liked recipes for user:', userId, forceRefresh ? '(forced refresh)' : '');
            const { data: likedData } = await getUserLikedRecipes(userId, 20, 0);
            if (likedData && likedData.data) {
              console.log('[useUserProfileScreen] Loaded liked recipes:', likedData.data.length);
              setLikedRecipes(likedData.data);
            } else {
              console.log('[useUserProfileScreen] No liked recipes returned');
            }
          } catch (error) {
            console.error('Error loading liked recipes:', error);
            likedRecipesLoadedRef.current = false; // Reset on error
          }
        }
        break;
      }
      case 'saved': {
        const shouldLoad = !savedRecipesLoadedRef.current || (forceRefresh && isViewingOwnProfile);
        if (shouldLoad) {
          savedRecipesLoadedRef.current = true;
          try {
            const { data: savedData } = await getUserSavedRecipes(userId, 20, 0);
            if (savedData && savedData.data) {
              setSavedRecipes(savedData.data);
            }
          } catch (error) {
            console.error('Error loading saved recipes:', error);
            savedRecipesLoadedRef.current = false; // Reset on error
          }
        }
        break;
      }
      case 'comments': {
        const shouldLoad = !commentedRecipesLoadedRef.current || (forceRefresh && isViewingOwnProfile);
        if (shouldLoad) {
          commentedRecipesLoadedRef.current = true;
          try {
            console.log('[useUserProfileScreen] Fetching commented recipes for user:', userId);
            const { data: commentedData } = await getUserCommentedRecipes(userId, 20, 0);
            if (commentedData && commentedData.data) {
              console.log('[useUserProfileScreen] Loaded commented recipes:', commentedData.data.length);
              setCommentedRecipes(commentedData.data);
            } else {
              console.log('[useUserProfileScreen] No commented recipes returned');
            }
          } catch (error) {
            console.error('Error loading commented recipes:', error);
            commentedRecipesLoadedRef.current = false; // Reset on error
          }
        }
        break;
      }
      case 'forks': {
        const shouldLoad = !remixedRecipesLoadedRef.current || (forceRefresh && isViewingOwnProfile);
        if (shouldLoad) {
          remixedRecipesLoadedRef.current = true;
          try {
            console.log('[useUserProfileScreen] Fetching forked recipes for user:', userId);
            const { data: forkedData } = await getUserForkedRecipes(userId, 20, 0);
            if (forkedData && forkedData.data) {
              console.log('[useUserProfileScreen] Loaded forked recipes:', forkedData.data.length);
              setRemixedRecipes(forkedData.data);
            } else {
              console.log('[useUserProfileScreen] No forked recipes returned');
            }
          } catch (error) {
            console.error('Error loading forked recipes:', error);
            remixedRecipesLoadedRef.current = false; // Reset on error
          }
        }
        break;
      }
    }
  }, [isViewingOwnProfile]); // Include isViewingOwnProfile in dependencies

  useEffect(() => {
    if (username) {
      // Reset loaded refs when username changes
      likedRecipesLoadedRef.current = false;
      savedRecipesLoadedRef.current = false;
      commentedRecipesLoadedRef.current = false;
      remixedRecipesLoadedRef.current = false;
      // Reset state arrays
      setLikedRecipes([]);
      setSavedRecipes([]);
      setCommentedRecipes([]);
      setRemixedRecipes([]);
      fetchUserData();
    }
  }, [username, fetchUserData]);

  // Load section data when active section changes
  useEffect(() => {
    if (profileUser && activeSection !== 'recipes') {
      // Allow refresh for likes section if viewing own profile and already loaded
      const forceRefresh = activeSection === 'likes' && isViewingOwnProfile && likedRecipesLoadedRef.current;
      loadSectionData(activeSection, profileUser.id, forceRefresh);
    }
  }, [activeSection, profileUser, loadSectionData, isViewingOwnProfile]);

  // Function to refresh a specific section
  const refreshSection = useCallback(async (section: ProfileSection) => {
    if (!profileUser) return;

    // Reset the loaded ref for the section to force reload
    switch (section) {
      case 'likes':
        likedRecipesLoadedRef.current = false;
        break;
      case 'saved':
        savedRecipesLoadedRef.current = false;
        break;
      case 'comments':
        commentedRecipesLoadedRef.current = false;
        break;
      case 'forks':
        remixedRecipesLoadedRef.current = false;
        break;
    }

    // Reload the section data
    await loadSectionData(section, profileUser.id, true);
  }, [profileUser, loadSectionData]);

  // EVENT HANDLERS
  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchUserData();
    setRefreshing(false);
  };

  const handleFollowToggle = async () => {
    if (!profileUser) return;

    try {
      if (isFollowing) {
        await unfollow(profileUser.id);
      } else {
        await follow(profileUser.id);
      }

      // Refetch stats to get updated follower count
      const { data: userStats } = await getUserStats(profileUser.id);
      if (userStats) {
        setStats(userStats);
      }
    } catch (error) {
      console.error('Error updating follow status:', error);
    }
  };

  // Animation handlers
  const handleStatPressIn = (scaleAnim: Animated.Value) => {
    Animated.spring(scaleAnim, {
      toValue: 0.95,
      useNativeDriver: true,
      tension: 300,
      friction: 10,
    }).start();
  };

  const handleStatPressOut = (scaleAnim: Animated.Value) => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 300,
      friction: 10,
    }).start();
  };

  // Derive section items based on activeSection
  const sectionItems = useMemo(() => {
    switch (activeSection) {
      case 'recipes':
        return recipes;
      case 'likes':
        return likedRecipes;
      case 'saved':
        return savedRecipes;
      case 'comments':
        return commentedRecipes;
      case 'forks':
        return remixedRecipes;
      default:
        return recipes;
    }
  }, [recipes, likedRecipes, savedRecipes, commentedRecipes, remixedRecipes, activeSection]);

  return {
    profileUser,
    stats,
    recipes,
    isLoading,
    error,
    isViewingOwnProfile,
    isBioExpanded,
    setIsBioExpanded,
    refreshing,
    handleRefresh,
    activeSection,
    setActiveSection,
    sectionItems,
    recipesScale,
    followersScale,
    followingScale,
    handleStatPressIn,
    handleStatPressOut,
    isFollowing,
    isFollowLoading,
    handleFollowToggle,
    cookingStats,
    refreshSection,
  };
}
