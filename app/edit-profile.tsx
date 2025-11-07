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
import { pickAndCompressImage, uriToBlob } from '@utils/imagePickerCompat';
import { containsProfanity } from '@utils/security';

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

  const handleSelectAvatar = async () => {
    const uri = await pickAndCompressImage({ aspect: [1, 1] });
    if (uri) {
      setAvatarUri(uri);
    }
  };

  const handleSelectBanner = async () => {
    const uri = await pickAndCompressImage({ aspect: [3, 1] });
    if (uri) {
      setBannerUri(uri);
    }
  };

  const handleSave = async () => {
    if (!displayName.trim() || !username.trim()) {
      Alert.alert('error', 'display name and username are required');
      return;
    }

    if (!user?.id) {
      Alert.alert('error', 'user not found');
      return;
    }

    // Client-side validation for profanity
    if (containsProfanity(username)) {
      Alert.alert('error', 'Username contains inappropriate content. Please choose a different username.');
      return;
    }

    if (containsProfanity(displayName)) {
      Alert.alert('error', 'Display name contains inappropriate content. Please choose a different name.');
      return;
    }

    setIsLoading(true);
    try {
      // Upload avatar first if a new one was selected
      if (avatarUri) {
        setIsUploadingAvatar(true);
        try {
          // Convert file URI to Uint8Array for upload (works cross-platform)
          const blob = await uriToBlob(avatarUri);

          // Upload avatar
          const { data: avatarUrl, error: uploadError } = await uploadAvatar(user.id, blob);

          if (uploadError) {
            Alert.alert('error', 'failed to upload avatar: ' + uploadError.message);
            setIsUploadingAvatar(false);
            setIsLoading(false);
            return;
          }

          // Avatar URL is automatically updated in user profile via service
          setIsUploadingAvatar(false);
        } catch (error) {
          console.error('Avatar upload error:', error);
          Alert.alert('error', 'failed to upload avatar');
          setIsUploadingAvatar(false);
          setIsLoading(false);
          return;
        }
      }

      // Upload banner if a new one was selected
      if (bannerUri) {
        setIsUploadingBanner(true);
        try {
          // Convert file URI to Uint8Array for upload (works cross-platform)
          const blob = await uriToBlob(bannerUri);

          // Upload cover/banner
          const { data: coverUrl, error: uploadError } = await uploadCover(user.id, blob);

          if (uploadError) {
            Alert.alert('error', 'failed to upload banner: ' + uploadError.message);
            setIsUploadingBanner(false);
            setIsLoading(false);
            return;
          }

          // Cover URL is automatically updated in user profile via service
          setIsUploadingBanner(false);
        } catch (error) {
          console.error('Banner upload error:', error);
          Alert.alert('error', 'failed to upload banner');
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
        Alert.alert('error', result.error.message || 'failed to update profile. please try again.');
      } else {
        Alert.alert('success', 'profile updated successfully!', [
          { text: 'ok', onPress: () => router.back() }
        ]);
      }
    } catch (error) {
      Alert.alert('error', 'failed to update profile. please try again.');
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
            edit profile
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
            onPress={handleSelectBanner}
            disabled={isUploadingBanner}
          >
            <Text size="sm" style={{ color: isUploadingBanner ? colors.textSecondary : colors.accentPrimary }}>
              {isUploadingBanner ? 'uploading...' : 'change banner'}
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
            onPress={handleSelectAvatar}
            disabled={isUploadingAvatar}
          >
            <Text size="sm" style={{ color: isUploadingAvatar ? colors.textSecondary : colors.accentPrimary }}>
              {isUploadingAvatar ? 'uploading...' : 'change photo'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Form Fields */}
        <View style={{ paddingHorizontal: 20 }}>
          <View style={{ marginBottom: 20 }}>
            <Text size="sm" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
              display name
            </Text>
            <Input
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="enter your display name"
            />
          </View>

          <View style={{ marginBottom: 20 }}>
            <Text size="sm" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
              username
            </Text>
            <Input
              value={username}
              onChangeText={setUsername}
              placeholder="enter your username"
              autoCapitalize="none"
            />
          </View>

          <View style={{ marginBottom: 32 }}>
            <Text size="sm" weight="bold" style={{ color: colors.text, marginBottom: 8 }}>
              bio
            </Text>
            <Input
              value={bio}
              onChangeText={setBio}
              placeholder="tell us about yourself"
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
            {isUploadingAvatar ? 'uploading avatar...' : isUploadingBanner ? 'uploading banner...' : isLoading ? 'saving...' : 'save changes'}
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
