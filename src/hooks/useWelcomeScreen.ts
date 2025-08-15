import {useState, useEffect} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {usePostHog} from 'posthog-react-native';

const WELCOME_SCREEN_KEY = 'welcome_screen_shown';

export const useWelcomeScreen = (userId?: string, isWelcomeScreenEnabled?: boolean) => {
  const [showWelcomeModal, setShowWelcomeModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const posthog = usePostHog();

  useEffect(() => {
    checkWelcomeScreenStatus();
  }, [userId, isWelcomeScreenEnabled]);

  const checkWelcomeScreenStatus = async () => {
    if (!userId || !isWelcomeScreenEnabled) {
      setIsLoading(false);
      return;
    }

    try {
      const hasSeenWelcome =  await AsyncStorage.getItem(
        `${WELCOME_SCREEN_KEY}_${userId}`,
      );
      if (!hasSeenWelcome) {
        setShowWelcomeModal(true);
      }
    } catch (error) {
      console.error('Error checking welcome screen status:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleWelcomeOptionSelect = async (option: 'work' | 'school' | 'other') => {
    if (!userId) return;

    try {
      posthog.identify(userId, {
        use_case: option,
      });
      await AsyncStorage.setItem(`${WELCOME_SCREEN_KEY}_${userId}`, 'true');
      
      setShowWelcomeModal(false);
    } catch (error) {
      console.error('Error handling welcome option selection:', error);
    }
  };

  const closeWelcomeModal = () => {
    setShowWelcomeModal(false);
  };

  return {
    showWelcomeModal,
    isLoading,
    handleWelcomeOptionSelect,
    closeWelcomeModal,
    isWelcomeScreenEnabled,
  };
};
