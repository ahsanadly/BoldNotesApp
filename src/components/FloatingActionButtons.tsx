import * as Sentry from '@sentry/react-native';
import {
  useFeatureFlag,
  useFeatureFlagWithPayload,
  usePostHog,
} from 'posthog-react-native';
import React, {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {
  Image,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {useDispatch, useSelector} from 'react-redux';
import FloatingMic from '../assets/Icons/NewRecording.png';
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
import {getCurrentLanguageName} from '../lib/notes.counthelper';
import {RootState} from '../store';
import {setLanguage} from '../store/slices/settingsSlice';
import LanguageSelector from './LanguageSelector';
import StartRecordingButtons from './StartRecordingButtons';
// import {startLiveActivityTimer} from '../native/NativeAudioSession';

const FloatingActionButtons = ({
  totalRecordingsCreated,
}: {
  totalRecordingsCreated: number;
}) => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const {t} = useTranslation();
  const {language} = useSelector((state: RootState) => state.settings);
  const [isLanguageModalVisible, setIsLanguageModalVisible] = useState(false);
  const dispatch = useDispatch();
  const posthog = usePostHog();
  const user = useSelector((state: RootState) => state.auth.user);
  const [variant, payload] = useFeatureFlagWithPayload('free-recording-limit');
  const isTrialEnabled = useFeatureFlag('trial-ability-toggle');
  const handleLanguageChange = (newLanguage: string) => {
    try {
      // Track language change
      Sentry.addBreadcrumb({
        category: 'settings',
        message: 'Recording language changed',
        level: 'info',
        data: {
          oldLanguage: language,
          newLanguage,
        },
      });

      dispatch(setLanguage(newLanguage));
    } catch (error) {
      console.error('Error changing language:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'settings',
          action: 'change-language',
        },
        extra: {
          oldLanguage: language,
          newLanguage,
        },
      });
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
            <View style={styles.swipeToCloseButton} />
            <View style={styles.modalTitleContainer}>
              <Text style={styles.modalTitle}>{t('new_recording')}</Text>
              <TouchableOpacity
                onPress={() => setIsLanguageModalVisible(true)}
                style={styles.languageButton}>
                <Text style={styles.languageButtonText}>
                  {getCurrentLanguageName(language)}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          <StartRecordingButtons
            totalRecordingsCreated={totalRecordingsCreated}
            onPress={() => setIsModalVisible(false)}
            recordingLimit={payload ? payload?.recording_limit : 3}
            isTrialEnabled={isTrialEnabled}
          />
        </View>
      </TouchableOpacity>
    </Modal>
  );

  const openModal = () => {
    posthog.capture('recording_types_opened', {
      user_id: user?.id || '',
    });
    setIsModalVisible(true);
    // startLiveActivityTimer();
  };
  return (
    <>
      <TouchableOpacity
        style={styles.newRecordingButtonContainer}
        onPress={openModal}>
        <TouchableOpacity style={styles.newRecordingButton} onPress={openModal}>
          <View style={styles.newRecordingButtonContent}>
            <Image source={FloatingMic} style={styles.floatingMicIcon} />
            <Text style={styles.newRecordingText}>{t('new_note')}</Text>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
      {isLanguageModalVisible && (
        <LanguageSelector
          title="Translation Language"
          onSelectLanguage={handleLanguageChange}
          currentLanguage={language}
          isModalVisible={isLanguageModalVisible}
          onCloseModal={() => setIsLanguageModalVisible(false)}
          isAppLanguage={false}
        />
      )}
      {!isLanguageModalVisible && renderModal()}
    </>
  );
};

export default FloatingActionButtons;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  floatingMicIcon: {
    width: 35,
    height: 35,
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
  swipeToCloseButton: {
    backgroundColor: '#051D2B',
    width: 73,
    height: 3,
    borderRadius: 1000,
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
    backgroundColor: theme.colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: '#1DC240',
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newRecordingButtonContainer: {
    position: 'absolute',
    bottom: 30,
    alignSelf: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(29, 211, 68, 0.3)',
    borderRadius: 100,
    padding: 5,
    borderColor: 'rgba(24, 177, 57, 0.14)',
    borderWidth: 1,
    width: '93%',
  },
  newRecordingButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  newRecordingText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FONTS.MANROPE.BOLD,
    fontWeight: '700',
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
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 40 : 0,
  },
  modalHeader: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontWeight: '500',
    color: '#051D2B',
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
  modalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 20,
  },
  languageButton: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E1E1E1',
    paddingHorizontal: 10,
  },
  languageButtonText: {
    fontSize: 16,
    color: '#212636',
    fontFamily: FONTS.MANROPE.REGULAR,
  },
});
