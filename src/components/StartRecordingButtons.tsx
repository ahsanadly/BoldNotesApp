import {useNavigation} from '@react-navigation/native';
import * as Sentry from '@sentry/react-native';
import Superwall from '@superwall/react-native-superwall';
import {useFeatureFlag, usePostHog} from 'posthog-react-native';
import React, {useCallback, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useSelector} from 'react-redux';
import ChevronRight from '../assets/Icons/ChevronRightWhite.png';
import MicIcon from '../assets/Icons/Mic.png';
import UploadIcon from '../assets/Icons/Upload.png';
import YoutubeIcon from '../assets/Icons/YoutubeVideo.png';
import {theme} from '../constants/THEME';
import {useAIDataConsent} from '../hooks/useAIDataConsent';
import {useSubscription} from '../hooks/useSubscription';
import liveActivityService from '../lib/liveActivityService';
import {checkNoteCount} from '../lib/notes.counthelper';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import {RootState} from '../store';
import AIDataConsentModal from './AIDataConsentModal';

const StartRecordingButtons = ({
  totalRecordingsCreated,
  onPress,
  recordingLimit,
  isTrialEnabled,
}: {
  totalRecordingsCreated: number;
  onPress?: () => void;
  recordingLimit: number;
  isTrialEnabled: boolean;
}) => {
  const navigation = useNavigation();
  const {isSubscribed, refresh: refreshSubscription} = useSubscription();
  const user = useSelector((state: RootState) => state.auth.user);
  const notes = useSelector((state: RootState) => state.notes.notes);
  const [loadingButton, setLoadingButton] = useState<
    'recording' | 'upload' | 'youtube' | null
  >(null);
  const {trackEvent} = useMarketingServiceHooks();
  const posthog = usePostHog();
  const isLiveActivityEnabled = useFeatureFlag('live-activity-recording');
  const {showConsentModal, requireConsent, handleConsent, handleDecline} =
    useAIDataConsent();
  const pendingNavigationRef = useRef<
    'recording' | 'upload' | 'youtube' | null
  >(null);

  const doNavigation = useCallback(
    (type: 'recording' | 'upload' | 'youtube') => {
    onPress?.();
    if (type === 'recording') {
      // Clean up any previous live activities before starting new recording
      if (Platform.OS === 'ios' && isLiveActivityEnabled) {
        console.log(
          '🧹 Cleaning up previous live activities before starting new recording...',
        );
        liveActivityService.cleanupOnRecordingScreenEnter();
      }

      posthog.capture('recording_started', {
        user_id: user?.id || '',
      });
      navigation.navigate('Recording' as never, {isLiveActivityEnabled});
    } else if (type === 'upload') {
      posthog.capture('file_upload_pressed', {
        user_id: user?.id || '',
      });
      navigation.navigate('FileUpload' as never);
    } else if (type === 'youtube') {
      posthog.capture('youtube_link_pressed', {
        user_id: user?.id || '',
      });
      navigation.navigate('YoutubeLink' as never);
    }
  }, [navigation, posthog, user?.id, isLiveActivityEnabled, onPress]);

  const handleNavigation = useCallback(
    (type: 'recording' | 'upload' | 'youtube') => {
      pendingNavigationRef.current = type;
      requireConsent(() => doNavigation(type));
    },
    [requireConsent, doNavigation],
  );

  const handlePressRecording = async (
    type: 'recording' | 'upload' | 'youtube',
  ) => {
    // return handleNavigation(type);
    if (loadingButton) {
      return;
    }
    try {
      setLoadingButton(type);
      await refreshSubscription();
      if (isSubscribed) {
        handleNavigation(type);
        return;
      }
      if (isTrialEnabled) {
        await Superwall.shared.register({
          placement: 'NotesListScreen',
        });
        return;
      } else {
        const totalCount = await checkNoteCount(user?.id ?? '');
        if (totalCount < recordingLimit) {
          handleNavigation(type);
        } else {
          trackEvent('subscription_viewed', {
            user_id: user?.id,
          });
          await Superwall.shared.register({
            placement: 'NotesListScreen',
          });
        }
      }
    } catch (error) {
      console.error('Error navigating to file upload:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'notes-list',
          action: 'navigate-to-file-upload',
        },
        extra: {
          isSubscribed,
          noteCount: notes.length,
          totalRecordingsCreated,
        },
      });
    } finally {
      setLoadingButton(null);
    }
  };

  return (
    <View style={styles.container}>
      <AIDataConsentModal
        isVisible={showConsentModal}
        onConsent={() => {
          handleConsent(() => {
            if (pendingNavigationRef.current) {
              doNavigation(pendingNavigationRef.current);
              pendingNavigationRef.current = null;
            }
          });
        }}
        onDecline={() => {
          pendingNavigationRef.current = null;
          handleDecline();
        }}
      />
      <TouchableOpacity
        style={styles.recordButton}
        disabled={!!loadingButton}
        onPress={() => handlePressRecording('recording')}>
        <View style={styles.row}>
          <Image source={MicIcon} style={styles.imageIcon} />
          <Text style={styles.recordText}>New Bold Note</Text>
        </View>
        {loadingButton === 'recording' ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Image source={ChevronRight} style={styles.chevron} />
        )}
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.secondaryButton}
        disabled={!!loadingButton}
        onPress={() => handlePressRecording('youtube')}>
        <View style={styles.row}>
          <Image source={YoutubeIcon} style={styles.imageIcon} />
          <Text style={styles.secondaryText}>Summarize YouTube Video</Text>
        </View>
        {loadingButton === 'youtube' ? (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        ) : (
          <Image
            source={ChevronRight}
            style={[styles.chevron, {tintColor: '#263556'}]}
          />
        )}
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.secondaryButton}
        disabled={!!loadingButton}
        onPress={() => handlePressRecording('upload')}>
        <View style={styles.row}>
          <Image source={UploadIcon} style={styles.imageIcon} />
          <Text style={styles.secondaryText}>Upload from Files</Text>
        </View>
        {loadingButton === 'upload' ? (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        ) : (
          <Image
            source={ChevronRight}
            style={[styles.chevron, {tintColor: '#263556'}]}
          />
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 24,
    gap: 5,
  },
  imageIcon: {
    width: 30,
    height: 30,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  recordButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 200,
    width: '100%',
    paddingHorizontal: 10,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  recordText: {
    color: '#fff',
    fontFamily: 'Manrope-Bold',
    fontWeight: '700',
    fontSize: 14,
  },
  secondaryButton: {
    backgroundColor: '#FFFFFF',
    borderRadius: 200,
    width: '100%',
    paddingHorizontal: 10,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.05,
    shadowRadius: 3.84,
  },
  secondaryText: {
    color: '#263556',
    fontFamily: 'Manrope-SemiBold',
    fontWeight: '500',
    fontSize: 14,
  },
  iconPlaceholder: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#e0e0e0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  chevron: {
    width: 24,
    height: 24,
    color: '#222',
    marginLeft: 8,
  },
});

export default StartRecordingButtons;
