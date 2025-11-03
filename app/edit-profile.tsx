import { useState } from 'react';
import { View, ScrollView, TouchableOpacity, Alert, Image as RNImage } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, Input, Button, Avatar } from '@components/base';
import { Image } from 'expo-image';
import { useTheme } from '@contexts';
import { useAuthStore } from '@stores';
import { uploadAvatar, uploadCover } from '@services/user';
import type { UserUpdate } from '@types';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { File } from 'expo-file-system';

export default function EditProfileScreen() {
  const { colors } = useTheme();
  const { user, updateProfile } = useAuthStore();

  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [bannerUri, setBannerUri] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photos');
      return;
    }
    
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    
    if (!result.canceled) {
      try {
        const compressed = await ImageManipulator.manipulateAsync(
          result.assets[0].uri,
          [{ resize: { width: 800, height: 800 } }],
          { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
        );
        setAvatarUri(compressed.uri);
      } catch (error) {
        Alert.alert('Error', 'Failed to process image');
      }
    }
  };

  const pickBannerImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to your photos');
      return;
    }
    
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [3, 1],
      quality: 0.8,
    });
    
    if (!result.canceled) {
      try {
        const compressed = await ImageManipulator.manipulateAsync(
          result.assets[0].uri,
          [],
          { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
        );
        setBannerUri(compressed.uri);
      } catch (error) {
        Alert.alert('Error', 'Failed to process image');
      }
    }
  };

  const handleSave = async () => {
    if (!displayName.trim() || !username.trim()) {
      Alert.alert('Error', 'Display name and username are required');
      return;
    }

    if (!user?.id) {
      Alert.alert('Error', 'User not found');
      return;
    }

    setIsLoading(true);
    try {
      // Upload avatar first if a new one was selected
      if (avatarUri) {
        setIsUploadingAvatar(true);
        try {
          // Read the file using new Expo FileSystem API
          const file = new File(avatarUri);
          const base64 = file.base64Sync();

          // Convert base64 to blob
          const blob = new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], {
            type: 'image/jpeg',
          });

          // Upload avatar
          const { data: avatarUrl, error: uploadError } = await uploadAvatar(user.id, blob);

          if (uploadError) {
            Alert.alert('Error', 'Failed to upload avatar: ' + uploadError.message);
            setIsUploadingAvatar(false);
            setIsLoading(false);
            return;
          }

          // Avatar URL is automatically updated in user profile via service
          setIsUploadingAvatar(false);
        } catch (error) {
          console.error('Avatar upload error:', error);
          Alert.alert('Error', 'Failed to upload avatar');
          setIsUploadingAvatar(false);
          setIsLoading(false);
          return;
        }
      }

      // Upload banner if a new one was selected
      if (bannerUri) {
        setIsUploadingBanner(true);
        try {
          // Read the file using new Expo FileSystem API
          const file = new File(bannerUri);
          const base64 = file.base64Sync();

          // Convert base64 to blob
          const blob = new Blob([Uint8Array.from(atob(base64), c => c.charCodeAt(0))], {
            type: 'image/jpeg',
          });

          // Upload cover/banner
          const { data: coverUrl, error: uploadError } = await uploadCover(user.id, blob);

          if (uploadError) {
            Alert.alert('Error', 'Failed to upload banner: ' + uploadError.message);
            setIsUploadingBanner(false);
            setIsLoading(false);
            return;
          }

          // Cover URL is automatically updated in user profile via service
          setIsUploadingBanner(false);
        } catch (error) {
          console.error('Banner upload error:', error);
          Alert.alert('Error', 'Failed to upload banner');
          setIsUploadingBanner(false);
          setIsLoading(false);
          return;
        }
      }

      // Update other profile fields
      const updateData = {
        display_name: displayName.trim(),
        username: username.trim(),
        bio: bio.trim(),
      } as UserUpdate;

      const result = await updateProfile(updateData);

      if (result.error) {
        console.error('Update failed:', result.error);
        Alert.alert('Error', result.error.message || 'Failed to update profile. Please try again.');
      } else {
        Alert.alert('Success', 'Profile updated successfully!', [
          { text: 'OK', onPress: () => router.back() }
        ]);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    } finally {
      setIsLoading(false);
      setIsUploadingAvatar(false);
      setIsUploadingBanner(false);
    }
  };

  const BANNER_HEIGHT = 120;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 16 }}>
          <TouchableOpacity onPress={() => router.back()} style={{ marginRight: 16 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text size="lg" weight="bold" style={{ color: colors.text }}>
            Edit Profile
          </Text>
        </View>

        {/* Banner Preview */}
        <View style={{ paddingHorizontal: 20, marginBottom: 24 }}>
          <View style={{ 
            height: BANNER_HEIGHT, 
            backgroundColor: colors.border,
            borderRadius: 12,
            overflow: 'hidden',
            marginBottom: 12,
            borderWidth: 1,
            borderColor: colors.border,
          }}>
            {bannerUri ? (
              <Image
                source={{ uri: bannerUri }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            ) : user?.cover_url ? (
              <Image
                source={{ uri: user.cover_url }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
            ) : (
              <View style={{ 
                width: '100%', 
                height: '100%', 
                backgroundColor: colors.accentPrimary,
                opacity: 0.15,
                justifyContent: 'center',
                alignItems: 'center',
              }}>
                <Ionicons name="image-outline" size={32} color={colors.text} />
              </View>
            )}
          </View>
          <TouchableOpacity 
            style={{ alignItems: 'center' }} 
            onPress={pickBannerImage}
            disabled={isUploadingBanner}
          >
            <Text size="sm" style={{ color: isUploadingBanner ? colors.textSecondary : colors.accentPrimary }}>
              {isUploadingBanner ? 'Uploading...' : 'Change Banner'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Profile Picture */}
        <View style={{ alignItems: 'center', paddingHorizontal: 20, marginBottom: 24 }}>
          <Avatar 
            size="xl" 
            uri={avatarUri || user?.avatar_url} 
            fallbackText={user?.display_name || user?.username || '?'}
          />
          <TouchableOpacity 
            style={{ marginTop: 12 }} 
            onPress={pickImage}
            disabled={isUploadingAvatar}
          >
            <Text size="sm" style={{ color: isUploadingAvatar ? colors.textSecondary : colors.accentPrimary }}>
              {isUploadingAvatar ? 'Uploading...' : 'Change Photo'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Form Fields */}
        <View style={{ paddingHorizontal: 20 }}>
          <View style={{ marginBottom: 20 }}>
            <Text size="sm" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
              Display Name
            </Text>
            <Input
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Enter your display name"
            />
          </View>

          <View style={{ marginBottom: 20 }}>
            <Text size="sm" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
              Username
            </Text>
            <Input
              value={username}
              onChangeText={setUsername}
              placeholder="Enter your username"
              autoCapitalize="none"
            />
          </View>

          <View style={{ marginBottom: 32 }}>
            <Text size="sm" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
              Bio
            </Text>
            <Input
              value={bio}
              onChangeText={setBio}
              placeholder="Tell us about yourself"
              multiline
              numberOfLines={3}
              style={{ height: 80, textAlignVertical: 'top' }}
            />
          </View>

          {/* Save Button */}
          <Button
            onPress={handleSave}
            loading={isLoading || isUploadingAvatar || isUploadingBanner}
            disabled={isLoading || isUploadingAvatar || isUploadingBanner}
            style={{ marginBottom: 20 }}
          >
            {isUploadingAvatar ? 'Uploading Avatar...' : isUploadingBanner ? 'Uploading Banner...' : isLoading ? 'Saving...' : 'Save Changes'}
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
