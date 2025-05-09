import {
  View,
  Text,
  TouchableOpacity,
  Image,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native';
import {Note} from '../store/slices/notesSlice';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import MicrophoneIcon from '../assets/Icons/Microphone.png';
import Superwall from '@superwall/react-native-superwall';
import * as Sentry from '@sentry/react-native';
import {checkNoteCount} from '../lib/notes.counthelper';
import {User} from '@supabase/supabase-js';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
import React, {useState} from 'react';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import {sendNoteEmailWithLoops} from '../lib/supabase';
import {useSelector} from 'react-redux';
import {RootState} from '../store';
import {AppEventsLogger} from 'react-native-fbsdk-next';
import {usePostHog} from 'posthog-react-native';

const FloatingActionButtons = ({
  navigation,
  refreshSubscription,
  user,
  isSubscribed,
  notes,
  totalRecordingsCreated,
}: {
  navigation: NativeStackNavigationProp<any>;
  refreshSubscription: () => Promise<void>;
  user: User | null;
  isSubscribed: boolean;
  notes: Note[];
  totalRecordingsCreated: number;
}) => {
  const [isRecordingLoading, setIsRecordingLoading] = useState(false);
  const [isUploadLoading, setIsUploadLoading] = useState(false);
  const {trackEvent} = useMarketingServiceHooks();
  const posthog = usePostHog();

  const handleRecordingPress = async () => {
    if (isRecordingLoading) {
      return;
    }
    AppEventsLogger.logEvent('RecordingStarted');
    posthog.capture('recording_started', {
      user_id: user?.id,
    });
    try {
      setIsRecordingLoading(true);
      await refreshSubscription();
      const status = (await Superwall.shared.getSubscriptionStatus()).status;
      if (status === 'ACTIVE') {
        navigation.navigate('Recording' as never);
        return;
      }
      const totalCount = await checkNoteCount(user?.id ?? '');
      if (totalCount < 3) {
        navigation.navigate('Recording' as never);
      } else {
        trackEvent('initiate_checkout', {
          totalCount,
          user_id: user?.id,
        });
        Superwall.shared
          .register({
            placement: 'RecordNote',
          })
          .finally(() => {
            setIsRecordingLoading(false);
          });
        return;
      }
    } catch (error) {
      console.error('Error navigating to recording:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'notes-list',
          action: 'navigate-to-recording',
        },
        extra: {
          isSubscribed,
          noteCount: notes.length,
          totalRecordingsCreated,
        },
      });
    } finally {
      // This will only execute if we didn't show Superwall
      setIsRecordingLoading(false);
    }
  };

  const handleUploadPress = async () => {
    if (isUploadLoading) return;

    try {
      setIsUploadLoading(true);
      await refreshSubscription();
      if (isSubscribed) {
        navigation.navigate('FileUpload' as never);
        return;
      }
      const totalCount = await checkNoteCount(user?.id ?? '');
      if (totalCount < 3) {
        navigation.navigate('FileUpload' as never);
      } else {
        trackEvent('initiate_checkout', {
          user_id: user?.id,
        });
        Superwall.shared
          .register({
            placement: 'RecordNote',
          })
          .finally(() => {
            setIsUploadLoading(false);
          });
        return;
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
      // This will only execute if we didn't show Superwall
      setIsUploadLoading(false);
    }
  };

  return (
    <View style={styles.floatingButtonsContainer}>
      <TouchableOpacity
        style={styles.microphoneIconContainer}
        disabled={isRecordingLoading}
        onPress={handleRecordingPress}>
        <View style={styles.settingsIconContainer}>
          {isRecordingLoading ? (
            <ActivityIndicator size="small" color="#34A853" />
          ) : (
            <Image source={MicrophoneIcon} style={styles.microphoneIcon} />
          )}
        </View>
        <Text style={styles.microphoneText}>
          {isRecordingLoading ? 'Loading...' : 'Start Recording'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.uploadIconContainer}
        disabled={isUploadLoading}
        onPress={handleUploadPress}>
        {isUploadLoading ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Icon name="file-upload" size={24} color="#FFFFFF" />
        )}
      </TouchableOpacity>
    </View>
  );
};

export default FloatingActionButtons;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  settingsIcon: {
    width: 24,
    height: 24,
  },
  microphoneIcon: {
    width: 24,
    height: 24,
  },
  searchIcon: {
    width: 24,
    height: 24,
  },
  microphoneText: {
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontSize: 18,
    color: '#FFF',
  },
  topContainer: {
    marginHorizontal: 16,
  },
  welcomeText: {
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontSize: 16,
    color: '#212636',
    marginVertical: 10,
  },
  microphoneIconContainer: {
    flexDirection: 'row',
    backgroundColor: '#34A853',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    gap: 20,
    width: 230,
    paddingVertical: 10,
  },
  settingsIconContainer: {
    backgroundColor: '#FFF',
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EAECF0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 50,
    // borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  menuButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    color: theme.text.dark,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  newButton: {
    width: 30,
    height: 30,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContainer: {
    padding: 16,
  },
  noteCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    flex: 1,
  },
  noteDate: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
  },
  notePreview: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  audioIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  audioDuration: {
    fontSize: 12,
    color: theme.colors.primary,
    marginLeft: 4,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#212636',
  },
  emptyStateText: {
    fontFamily: FONTS.MANROPE.REGULAR,
    fontSize: 12,
    color: '#71717A',
    textAlign: 'center',
  },
  emptyListContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swipeableContainer: {
    flexDirection: 'row',
    marginBottom: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  deleteAction: {
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 20,
  },
  editAction: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteActionText: {
    color: '#FF3B30',
    fontSize: 12,
    marginTop: 4,
    fontWeight: '600',
  },
  editActionText: {
    color: '#007AFF',
    fontSize: 12,
    marginTop: 4,
    fontWeight: '600',
  },
  searchWrapper: {
    overflow: 'hidden',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    marginHorizontal: 16,
    marginVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 12,
    height: 52,
    borderWidth: 1,
    borderColor: '#E1E1E1',
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    marginLeft: 8,
    color: '#000',
  },
  noRecordingIcon: {
    width: 101,
    height: 101,
  },
  clearButton: {
    padding: 4,
  },
  recordingBadge: {
    backgroundColor: '#212636',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
  },
  floatingButtonsContainer: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  uploadIconContainer: {
    backgroundColor: '#34A853',
    width: 68,
    height: 68,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
});
