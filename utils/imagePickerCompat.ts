import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Alert } from 'react-native';

/**
 * Get the correct media type Images constant for the current SDK version
 * Handles both MediaType (newer) and MediaTypeOptions (older/deprecated)
 */
function getImagePickerMediaTypeImages() {
  try {
    // Try the newer MediaType API first
    const mediaType = (ImagePicker as any).MediaType?.Images;
    if (mediaType !== undefined) {
      return mediaType;
    }
  } catch (e) {
    // Fall through to legacy API
  }

  // Fall back to older MediaTypeOptions API
  return ImagePicker.MediaTypeOptions.Images;
}

interface PickAndCompressOptions {
  aspect: [number, number];
  quality?: number;
  showPermissionAlert?: boolean;
}

/**
 * Unified image picker + compressor helper
 * - Requests library permissions
 * - Opens image library with specified aspect ratio
 * - Compresses the selected image
 * - Returns the URI or null if canceled/failed
 * 
 * Handles SDK version differences and common failure modes
 */
export async function pickAndCompressImage({
  aspect,
  quality = 0.8,
  showPermissionAlert = true,
}: PickAndCompressOptions): Promise<string | null> {
  try {
    // Request permissions
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      if (showPermissionAlert) {
        Alert.alert('permission needed', 'please allow access to your photos');
      }
      return null;
    }

    // Get the correct media type constant for this SDK version
    const mediaTypes = getImagePickerMediaTypeImages();

    // Launch image picker
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes,
      allowsEditing: true,
      aspect,
      quality,
    });

    if (result.canceled) {
      return null;
    }

    if (!result.assets || result.assets.length === 0) {
      Alert.alert('error', 'no image selected');
      return null;
    }

    const selectedUri = result.assets[0].uri;

    // Compress the image
    try {
      const compressed = await ImageManipulator.manipulateAsync(
        selectedUri,
        [], // No transformations needed, just compression
        { compress: quality, format: ImageManipulator.SaveFormat.JPEG }
      );
      return compressed.uri;
    } catch (compressionError) {
      console.error('Image compression failed:', compressionError);
      // Return original URI if compression fails
      return selectedUri;
    }
  } catch (error) {
    console.error('Image picker error:', error);
    Alert.alert('error', 'failed to select image');
    return null;
  }
}

/**
 * Convert a local file URI to a Uint8Array for upload
 * Works cross-platform with Expo - uses arrayBuffer instead of blob()
 * which is not reliably supported in React Native
 */
export async function uriToBlob(uri: string): Promise<Uint8Array> {
  try {
    const response = await fetch(uri);
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.status}`);
    }
    const arrayBuffer = await response.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    if (bytes.length === 0) {
      throw new Error('Failed to convert URI to array: empty result');
    }
    return bytes;
  } catch (error) {
    console.error('URI to array conversion failed:', error);
    throw error;
  }
}
