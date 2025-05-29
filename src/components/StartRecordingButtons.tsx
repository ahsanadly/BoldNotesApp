import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  ActivityIndicator,
} from 'react-native';
import MicIcon from '../assets/Icons/Mic.png';
import YoutubeIcon from '../assets/Icons/YoutubeVideo.png';
import UploadIcon from '../assets/Icons/Upload.png';
import {theme} from '../constants/THEME';
import Icon from 'react-native-vector-icons/MaterialIcons';
import {FONTS} from '../constants/fonts';
import {useNavigation} from '@react-navigation/native';
import {useSubscription} from '../hooks/useSubscription';
import {useSelector} from 'react-redux';
import {RootState} from '../store';
import Superwall from '@superwall/react-native-superwall';
import * as Sentry from '@sentry/react-native';
import {checkNoteCount} from '../lib/notes.counthelper';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import {AppEventsLogger} from 'react-native-fbsdk-next';
import {usePostHog} from 'posthog-react-native';
import {useState} from 'react';
import appsFlyer from 'react-native-appsflyer';

const StartRecordingButtons = ({
  totalRecordingsCreated,
  onPress,
}: {
  totalRecordingsCreated: number;
  onPress?: () => void;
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

  const handleNavigation = (type: 'recording' | 'upload' | 'youtube') => {
    onPress?.();
    if (type === 'recording') {
      posthog.capture('recording_started', {
        user_id: user?.id || '',
      });
      appsFlyer.logEvent('af_recording_started', {
        user_id: user?.id || '',
      });
      AppEventsLogger.logEvent('recording_started', {
        user_id: user?.id || '',
      });
      navigation.navigate('Recording' as never);
    } else if (type === 'upload') {
      posthog.capture('file_upload_pressed', {
        user_id: user?.id || '',
      });
      appsFlyer.logEvent('af_file_upload_pressed', {
        user_id: user?.id || '',
      });
      AppEventsLogger.logEvent('file_upload_pressed', {
        user_id: user?.id || '',
      });
      navigation.navigate('FileUpload' as never);
    } else if (type === 'youtube') {
      posthog.capture('youtube_link_pressed', {
        user_id: user?.id || '',
      });
      appsFlyer.logEvent('af_youtube_link_pressed', {
        user_id: user?.id || '',
      });
      AppEventsLogger.logEvent('youtube_link_pressed', {
        user_id: user?.id || '',
      });
      navigation.navigate('YoutubeLink' as never);
    }
  };

  const handlePressRecording = async (
    type: 'recording' | 'upload' | 'youtube',
  ) => {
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
      const totalCount = await checkNoteCount(user?.id ?? '');
      if (totalCount < 3) {
        handleNavigation(type);
      } else {
        trackEvent('subscription_viewed', {
          user_id: user?.id,
        });
        await Superwall.shared.register({
          placement: 'RecordNote',
        });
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
      <TouchableOpacity
        style={styles.recordButton}
        disabled={!!loadingButton}
        onPress={() => handlePressRecording('recording')}>
        <View style={styles.row}>
          <Image source={MicIcon} style={styles.imageIcon} />
          <Text style={styles.recordText}>Start Audio Recording</Text>
        </View>
        {loadingButton === 'recording' ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Icon name="chevron-right" size={25} color="#fff" />
        )}
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.secondaryButton}
        disabled={!!loadingButton}
        onPress={() => handlePressRecording('youtube')}>
        <View style={styles.row}>
          <Image source={YoutubeIcon} style={styles.imageIcon} />
          <Text style={styles.secondaryText}>YouTube Video</Text>
        </View>
        {loadingButton === 'youtube' ? (
          <ActivityIndicator size="small" color={theme.colors.primary} />
        ) : (
          <Icon name="chevron-right" size={25} color="#000" />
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
          <Icon name="chevron-right" size={25} color="#000" />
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
    borderRadius: 24,
    width: '100%',
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    borderColor: '#00000016',
    borderWidth: 1,
  },
  recordText: {
    color: '#fff',
    fontFamily: FONTS.MANROPE.BOLD,
    fontSize: 14,
  },
  secondaryButton: {
    backgroundColor: 'rgba(33, 38, 54, 0.05)',
    borderRadius: 24,
    width: '100%',
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    borderColor: 'rgba(33, 38, 54, 0.1)',
    borderWidth: 1,
  },
  secondaryText: {
    color: '#000',
    fontFamily: FONTS.MANROPE.MEDIUM,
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
    fontSize: 22,
    color: '#222',
    marginLeft: 8,
  },
});

export default StartRecordingButtons;
