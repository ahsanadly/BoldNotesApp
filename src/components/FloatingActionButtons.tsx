import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
  Modal,
} from 'react-native';
import {Note} from '../store/slices/notesSlice';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Superwall from '@superwall/react-native-superwall';
import * as Sentry from '@sentry/react-native';
import {checkNoteCount} from '../lib/notes.counthelper';
import {User} from '@supabase/supabase-js';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
import React, {useState} from 'react';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import {AppEventsLogger} from 'react-native-fbsdk-next';
import {usePostHog} from 'posthog-react-native';
import {useTranslation} from 'react-i18next';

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
  const [isLoading, setIsLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const {trackEvent} = useMarketingServiceHooks();
  const posthog = usePostHog();
  const {t} = useTranslation();

  const handleNavigation = (type: 'recording' | 'upload' | 'youtube') => {
    if (type === 'recording') {
      posthog.capture('recording_pressed', {
        user_id: user?.id || '',
      });
      AppEventsLogger.logEvent('recording_pressed', {
        user_id: user?.id || '',
      });
      navigation.navigate('Recording' as never);
    } else if (type === 'upload') {
      posthog.capture('file_upload_pressed', {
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
      AppEventsLogger.logEvent('youtube_link_pressed', {
        user_id: user?.id || '',
      });
      navigation.navigate('YoutubeLink' as never);
    }
    setIsModalVisible(false);
  };

  const handlePressRecording = async (
    type: 'recording' | 'upload' | 'youtube',
  ) => {
    if (isLoading) {
      return;
    }

    setIsModalVisible(false);
    try {
      setIsLoading(true);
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
      setIsLoading(false);
    }
  };

  const renderModal = () => (
    <Modal
      visible={isModalVisible}
      transparent
      animationType="slide"
      onRequestClose={() => setIsModalVisible(false)}>
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => setIsModalVisible(false)}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{t('new_recording')}</Text>
            <TouchableOpacity
              onPress={() => setIsModalVisible(false)}
              style={styles.closeButton}>
              <Icon name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.optionButton}
            onPress={() => handlePressRecording('recording')}>
            <Icon name="microphone" size={24} color={theme.colors.primary} />
            <Text style={styles.optionText}>{t('start_audio')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionButton}
            onPress={() => handlePressRecording('upload')}>
            <Icon name="file-upload" size={24} color={theme.colors.primary} />
            <Text style={styles.optionText}>{t('upload_from_files')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.optionButton}
            onPress={() => handlePressRecording('youtube')}>
            <Icon name="youtube" size={24} color={theme.colors.primary} />
            <Text style={styles.optionText}>{t('youtube_video')}</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );

  return (
    <>
      <TouchableOpacity
        style={styles.newRecordingButton}
        disabled={isLoading}
        onPress={() => setIsModalVisible(true)}>
        {isLoading ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <>
            <Icon name="plus" size={24} color="#FFFFFF" />
            <Text style={styles.newRecordingText}>{t('new_recording')}</Text>
          </>
        )}
      </TouchableOpacity>
      {renderModal()}
    </>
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
  newRecordingButton: {
    position: 'absolute',
    bottom: 50,
    alignSelf: 'center',
    flexDirection: 'row',
    backgroundColor: theme.colors.primary,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 30,
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  newRecordingText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#212636',
  },
  closeButton: {
    padding: 4,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
    marginBottom: 12,
    gap: 12,
  },
  optionText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#212636',
  },
});
