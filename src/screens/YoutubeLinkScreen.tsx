import {useNavigation} from '@react-navigation/native';
import {usePostHog} from 'posthog-react-native';
import React, {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {
  Alert,
  Clipboard,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {useDispatch, useSelector} from 'react-redux';
import LanguageIcon from '../assets/Icons/AudioLanguage.png';
import ChevronIcon from '../assets/Icons/ChevronRight.png';
import CopyIcon from '../assets/Icons/Copy.png';
import WarningIcon from '../assets/Icons/Warning.png';
import YoutubeIcon from '../assets/Icons/Youtube.png';
import Header from '../components/Header';
import LanguageSelector from '../components/LanguageSelector';
import ProcessingLoader from '../components/ProcessingLoader';
import RecordingTypeSelector from '../components/RecordingTypeSelector';
import {FONTS} from '../constants/fonts';
import {DEFAULT_RECORDING_TYPE} from '../constants/recordingTypes';
import {theme} from '../constants/THEME';
import NativeAudioSession from '../native/NativeAudioSession';
import type {RootState} from '../store';
import {addLocalNote} from '../store/slices/localNotesSlice';
import {
  addNote,
  addProcessingNote,
  removeProcessingNote,
} from '../store/slices/notesSlice';
import {extractVideoId, processYoutubeVideo} from '../utils/youtubeProcessor';

export default function YoutubeLinkScreen() {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const posthog = usePostHog();
  const user = useSelector((state: RootState) => state.auth.user);
  const language = useSelector((state: RootState) => state.settings.language);
  const notesLanguage = useSelector(
    (state: RootState) => state.settings.notesLanguage,
  );
  const {t} = useTranslation();
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [isAudioLanguageModalVisible, setIsAudioLanguageModalVisible] =
    useState(false);
  const [isSummaryLanguageModalVisible, setIsSummaryLanguageModalVisible] =
    useState(false);
  const [isRecordingTypeModalVisible, setIsRecordingTypeModalVisible] =
    useState(false);
  const [selectedAudioLanguage, setSelectedAudioLanguage] = useState(language);
  const [selectedSummaryLanguage, setSelectedSummaryLanguage] =
    useState(notesLanguage);
  const [selectedRecordingType, setSelectedRecordingType] = useState(
    DEFAULT_RECORDING_TYPE.id,
  );
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const {email, name} = useSelector((state: RootState) => state.auth.user);
  const generateShareUrls = useSelector(
    (state: RootState) => state.settings.generateShareUrls,
  );
  const customVocabulary = useSelector(
    (state: RootState) => state.settings.customVocabulary,
  );

  // Add processing steps state
  const [processingSteps, setProcessingSteps] = useState([
    {label: 'Fetching Transcript', completed: false, current: true},
    {label: 'Creating Summary', completed: false, current: false},
    {label: 'Saving Note', completed: false, current: false},
  ]);

  // Add current processing note ID state
  const [currentProcessingNoteId, setCurrentProcessingNoteId] = useState<
    string | null
  >(null);

  // Add function to update processing steps
  const updateProcessingStep = (stepIndex: number) => {
    setProcessingSteps(prevSteps => {
      return prevSteps.map((step, index) => {
        if (index < stepIndex) {
          // Previous steps are completed
          return {...step, completed: true, current: false};
        } else if (index === stepIndex) {
          // Current step is active but not completed
          return {...step, completed: false, current: true};
        } else {
          // Future steps are neither completed nor current
          return {...step, completed: false, current: false};
        }
      });
    });
  };

  // Add close handler for processing loader
  const handleCloseProcessing = () => {
    navigation.goBack();
  };

  const handleAudioLanguageChange = (newLanguage: string) => {
    setSelectedAudioLanguage(newLanguage);
    setIsAudioLanguageModalVisible(false);
  };

  const handleSummaryLanguageChange = (newLanguage: string) => {
    setSelectedSummaryLanguage(newLanguage);
    setIsSummaryLanguageModalVisible(false);
  };

  const handleRecordingTypeChange = (newType: string) => {
    setSelectedRecordingType(newType);
    setIsRecordingTypeModalVisible(false);
  };

  const handleYoutubeProcess = async () => {
    if (!youtubeUrl) {
      Alert.alert('Error', 'Please enter a YouTube URL');
      return;
    }

    const videoId = extractVideoId(youtubeUrl);
    if (!videoId) {
      Alert.alert('Error', 'Invalid YouTube URL');
      return;
    }

    // Reset processing steps to initial state
    setProcessingSteps([
      {label: 'Fetching Transcript', completed: false, current: true},
      {label: 'Creating Summary', completed: false, current: false},
      {label: 'Saving Note', completed: false, current: false},
    ]);

    setIsProcessing(true);
    setProcessingProgress(10);

    // Generate processing note ID and add to Redux
    const processingNoteId = `processing_${Date.now()}`;

    dispatch(
      addProcessingNote({
        id: processingNoteId,
        title: 'Processing...',
        audioPath: '',
        duration: 0,
        created_at: new Date().toISOString(),
        progress: 0,
        currentStep: 0,
        steps: [
          {
            label: 'Fetching Transcript',
            completed: false,
            current: true,
          },
          {label: 'Creating Summary', completed: false, current: false},
          {label: 'Saving Note', completed: false, current: false},
        ],
      }),
    );

    setCurrentProcessingNoteId(processingNoteId);

    try {
      const processingResult = await processYoutubeVideo({
        youtubeUrl: youtubeUrl,
        videoId: videoId,
        user,
        notesLanguage: selectedSummaryLanguage,
        email: email ?? '',
        name: name ?? '',
        posthog,
        dispatch,
        addNote,
        addLocalNote,
        updateProcessingStep,
        setProcessingProgress: (progress: number) => {
          console.log(
            '📊 YoutubeLinkScreen setProcessingProgress called with:',
            progress,
          );
          setProcessingProgress(progress);
        },
        NativeAudioSession: NativeAudioSession,
        isLiveActivityEnabled: false, // YouTube processing doesn't use Live Activity
        processingNoteId: processingNoteId,
        generateShareUrls,
        customVocabulary,
        recordingType: selectedRecordingType,
      });

      if (processingResult.success) {
        console.log(
          '✅ Processing result success, noteId:',
          processingResult.noteId,
        );
        // Progress is already set to 100% in processYoutubeVideo function
        // Remove processing note from Redux
        if (currentProcessingNoteId) {
          dispatch(removeProcessingNote(currentProcessingNoteId));
          setCurrentProcessingNoteId(null);
        }

        console.log('⏰ Setting up timeout for navigation...');
        setTimeout(() => {
          console.log('⏰ Timeout triggered, isProcessing:', isProcessing);
          // Only navigate if user is still on processing screen
          if (isProcessing) {
            console.log(
              '🚀 Navigating to NoteView with noteId:',
              processingResult.noteId,
            );
            console.log('🔄 Setting isProcessing to false before navigation');
            // @ts-ignore
            navigation.replace('NoteView', {noteId: processingResult.noteId});
          } else {
            console.log(
              '⚠️ User is no longer on processing screen, skipping navigation',
            );
          }
        }, 1500); // Show final status for 1.5 seconds before ending
        if (navigation.canGoBack()) {
          setIsProcessing(false); // Set processing to false before navigation
          navigation.goBack();
        }
      } else {
        // Handle local save case
        console.log('🔄 Setting isProcessing to false (local save)');
        setIsProcessing(false);
        setProcessingProgress(0);

        // Remove processing note from Redux
        if (currentProcessingNoteId) {
          dispatch(removeProcessingNote(currentProcessingNoteId));
          setCurrentProcessingNoteId(null);
        }

        Alert.alert(
          'Connection is Unstable',
          "Don't worry your video is saved. We will try and sync it again later.",
          [
            {
              text: t('ok'),
              onPress: () => {
                navigation.goBack();
              },
            },
          ],
        );
      }
    } catch (error: any) {
      console.error('YouTube processing error:', error);
      console.log('🔄 Setting isProcessing to false (error)');
      setIsProcessing(false);
      setProcessingProgress(0);

      // Remove processing note from Redux
      if (currentProcessingNoteId) {
        dispatch(removeProcessingNote(currentProcessingNoteId));
        setCurrentProcessingNoteId(null);
      }

      Alert.alert(
        'Error',
        'Failed to process YouTube video. Please try again.',
      );
    }
  };

  const handleCopyUrl = async () => {
    try {
      const clipboardContent = await Clipboard.getString();
      if (clipboardContent) {
        setYoutubeUrl(clipboardContent);
      }
    } catch (error) {
      console.error('Error reading clipboard:', error);
    }
  };

  // Helper function to get language name from code
  const getLanguageName = (languageCode: string) => {
    const SUPPORTED_LANGUAGES = {
      'English (US)': 'en-US',
      'English (UK)': 'en-GB',
      Spanish: 'es-ES',
      French: 'fr-FR',
      German: 'de-DE',
      Italian: 'it-IT',
      Portuguese: 'pt-PT',
      Dutch: 'nl-NL',
      Hindi: 'hi-IN',
      Japanese: 'ja-JP',
      Korean: 'ko-KR',
      'Chinese (Simplified)': 'zh-CN',
      Russian: 'ru-RU',
      Arabic: 'ar-SA',
    };

    return (
      Object.keys(SUPPORTED_LANGUAGES).find(
        key =>
          SUPPORTED_LANGUAGES[key as keyof typeof SUPPORTED_LANGUAGES] ===
          languageCode,
      ) || 'English (US)'
    );
  };

  // Helper function to get recording type name from code
  const getRecordingTypeName = (typeId: string) => {
    const RECORDING_TYPES = {
      general: 'General',
      lecture_seminar: 'Lecture/Seminar',
      medical_consultation: 'Medical Consultation',
      therapy_session: 'Therapy Session',
      interview: 'Interview',
      conference: 'Conference',
      podcast: 'Podcast',
    };

    return RECORDING_TYPES[typeId as keyof typeof RECORDING_TYPES] || 'General';
  };

  return (
    <>
      {isProcessing ? (
        <ProcessingLoader
          progress={processingProgress}
          steps={processingSteps}
          subMessage="Long recordings may take a few minutes to summarize, you may close this screen while it processes."
          onClose={handleCloseProcessing}
          showCloseButton={true}
        />
      ) : (
        <View style={styles.container}>
          <Header
            title={t('youtube_notes')}
            titleStyle={styles.headerTitle}
            backIconStyle={styles.headerBackIcon}
            backButtonStyle={styles.headerBackButton}
            showBackButton
            onBackPress={() => navigation.goBack()}
          />

          <KeyboardAvoidingView
            style={styles.keyboardAvoidingView}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}>
            <View style={styles.contentWrapper}>
              <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                <View style={styles.content}>
                  <Image source={YoutubeIcon} style={styles.youtubeIcon} />
                  <Text style={styles.description}>{t('paste_a_link')}</Text>
                  <View style={styles.titleInputContainer}>
                    <TextInput
                      style={styles.titleInput}
                      placeholder={t('paste_a_link_placeholder')}
                      placeholderTextColor="#7E8180"
                      maxLength={100}
                      value={youtubeUrl}
                      onChangeText={setYoutubeUrl}
                    />
                    <TouchableOpacity
                      style={styles.languageSelector}
                      onPress={() => setIsRecordingTypeModalVisible(true)}>
                      <Image
                        source={LanguageIcon}
                        style={styles.languageSelectorIcon}
                      />
                      <View style={styles.languageSelectorContent}>
                        <Text style={styles.languageLabel}>Note Type</Text>
                        <View style={styles.languageValueContainer}>
                          <Text style={styles.languageValue}>
                            {getRecordingTypeName(selectedRecordingType)}
                          </Text>
                          <Image source={ChevronIcon} style={styles.chevron} />
                        </View>
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleCopyUrl}
                      style={styles.copyIconContainer}>
                      <Text style={styles.copyIconText}>
                        Paste from clipboard
                      </Text>
                      <Image source={CopyIcon} style={styles.copyIcon} />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.warningContainer}>
                    <Image source={WarningIcon} style={styles.warningIcon} />
                    <Text style={styles.descriptionFaded}>
                      {t('youtube_warning')}
                    </Text>
                  </View>
                </View>
              </ScrollView>

              <View style={styles.buttonWrapper}>
                <TouchableOpacity
                  style={styles.fileButton}
                  onPress={handleYoutubeProcess}>
                  <Text style={styles.fileButtonText}>
                    {t('summarize_video')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>

          {/* Language Selectors Modals */}
          <LanguageSelector
            onSelectLanguage={handleAudioLanguageChange}
            currentLanguage={selectedAudioLanguage}
            isModalVisible={isAudioLanguageModalVisible}
            onCloseModal={() => setIsAudioLanguageModalVisible(false)}
          />

          <LanguageSelector
            onSelectLanguage={handleSummaryLanguageChange}
            currentLanguage={selectedSummaryLanguage}
            isModalVisible={isSummaryLanguageModalVisible}
            onCloseModal={() => setIsSummaryLanguageModalVisible(false)}
          />

          <RecordingTypeSelector
            currentType={selectedRecordingType}
            onSelectType={handleRecordingTypeChange}
            isModalVisible={isRecordingTypeModalVisible}
            onCloseModal={() => setIsRecordingTypeModalVisible(false)}
          />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  contentWrapper: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  buttonWrapper: {
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  scrollInnter: {
    flex: 1,
    justifyContent: 'space-between',
  },
  content: {
    padding: 20,
    alignItems: 'center',
  },
  description: {
    fontSize: 20,
    color: '#263556',
    marginBottom: 24,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontWeight: '600',
  },
  descriptionFaded: {
    fontSize: 14,
    color: '#263556',
    fontFamily: FONTS.MANROPE.REGULAR,
    width: '70%',
  },
  languageSelector: {
    borderRadius: 12,
    padding: 10,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  languageLabel: {
    fontSize: 14,
    color: '#757575',
    marginBottom: 8,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  languageValueContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  languageValue: {
    fontSize: 16,
    color: '#212636',
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  chevron: {
    width: 17,
    height: 17,
    tintColor: '#263556',
  },
  fileButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 999,
    padding: 16,
    alignItems: 'center',
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.16)',
  },
  fileButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FONTS.MANROPE.BOLD,
    fontWeight: '700',
  },
  selectedFileContainer: {
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  selectedFileLabel: {
    fontSize: 14,
    color: '#757575',
    marginBottom: 8,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  selectedFileName: {
    fontSize: 16,
    color: '#212636',
    fontFamily: FONTS.MANROPE.MEDIUM,
    marginBottom: 4,
  },
  selectedFileSize: {
    fontSize: 14,
    color: '#757575',
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  titleInput: {
    height: 50,
    borderWidth: 2,
    borderColor: '#EAEAEA',
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    marginBottom: 24,
    backgroundColor: '#FAFAFA',
  },
  uploadButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  uploadButtonDisabled: {
    backgroundColor: '#A8D5AA',
  },
  uploadButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  headerTitle: {
    color: '#212636',
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontSize: 18,
  },
  headerBackIcon: {
    tintColor: theme.icon.dark,
  },
  headerBackButton: {
    borderWidth: 1,
    borderColor: '#EBEAED',
  },
  youtubeIcon: {
    width: 50,
    height: 35.02,
    marginBottom: 20,
    marginTop: 40,
  },
  titleInputContainer: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
  },
  copyIconContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  copyIcon: {
    width: 17,
    height: 20,
    tintColor: '#7E8180',
  },
  copyIconText: {
    fontSize: 14,
    color: '#263556',
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  warningIcon: {
    width: 17,
    height: 17,
    tintColor: '#EF9761',
  },
  warningContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 30,
    textAlign: 'left',
    alignSelf: 'flex-start',
  },
  languageSelectorsContainer: {
    width: '100%',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 10,
    marginBottom: 20,
  },
  languageSelectorIcon: {
    width: 40,
    height: 40,
    marginRight: 10,
  },
  languageSelectorContent: {
    flex: 1,
  },
  languageSelectorSeparator: {
    height: 1,
    backgroundColor: '#EBEAED',
  },
});
