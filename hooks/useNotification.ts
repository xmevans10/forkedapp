import { useState, useCallback } from 'react';

interface UseNotificationReturn {
  bannerVisible: boolean;
  bannerMessage: string;
  bannerType: 'success' | 'info' | 'error';
  showBanner: (message: string, type?: 'success' | 'info' | 'error') => void;
  dismissBanner: () => void;
}

export function useNotification(): UseNotificationReturn {
  const [bannerVisible, setBannerVisible] = useState(false);
  const [bannerMessage, setBannerMessage] = useState('');
  const [bannerType, setBannerType] = useState<'success' | 'info' | 'error'>('info');

  const showBanner = useCallback((message: string, type: 'success' | 'info' | 'error' = 'info') => {
    setBannerMessage(message);
    setBannerType(type);
    setBannerVisible(true);
  }, []);

  const dismissBanner = useCallback(() => {
    setBannerVisible(false);
  }, []);

  return {
    bannerVisible,
    bannerMessage,
    bannerType,
    showBanner,
    dismissBanner,
  };
}







