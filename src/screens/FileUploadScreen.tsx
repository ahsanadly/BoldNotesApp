import * as DocumentPicker from '@react-native-documents/picker';
import {useNavigation} from '@react-navigation/native';
import {usePostHog} from 'posthog-react-native';
import React, {useState} from 'react';
import {
  Alert,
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
import RNFS from 'react-native-fs';
import Sound from 'react-native-sound';
import {useDispatch, useSelector} from 'react-redux';
import type {RootState} from '../store';
import {addLocalNote} from '../store/slices/localNotesSlice';
import {
  addNote,
  addProcessingNote,
  removeProcessingNote,
} from '../store/slices/notesSlice';

import Header from '../components/Header';
import ProcessingLoader from '../components/ProcessingLoader';
import {FONTS} from '../constants/fonts';

// Import language selector component
import {useTranslation} from 'react-i18next';
import LanguageIcon from '../assets/Icons/AudioLanguage.png';
import ChevronIcon from '../assets/Icons/ChevronRight.png';
import UploadScreenIcon from '../assets/Icons/UploadScreenIcon.png';
import LanguageSelector from '../components/LanguageSelector';
import RecordingTypeSelector from '../components/RecordingTypeSelector';
import {DEFAULT_RECORDING_TYPE} from '../constants/recordingTypes';
import {theme} from '../constants/THEME';
import NativeAudioSession from '../native/NativeAudioSession';
import {processFileUpload} from '../utils/fileUploadProcessor';
import {generateUUID} from '../utils/idGenerator';

export default function FileUploadScreen() {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const posthog = usePostHog();
  const user = useSelector((state: RootState) => state.auth.user);
  const language = useSelector((state: RootState) => state.settings.language);
  const notesLanguage = useSelector(
    (state: RootState) => state.settings.notesLanguage,
  );
  const [customTitle, setCustomTitle] = useState('');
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
  const [meetingDescription, setMeetingDescription] = useState('');
  const {email, name} = useSelector((state: RootState) => state.auth.user);
  const generateShareUrls = useSelector(
    (state: RootState) => state.settings.generateShareUrls,
  );
  const customVocabulary = useSelector(
    (state: RootState) => state.settings.customVocabulary,
  );

  // Add processing steps state
  const [processingSteps, setProcessingSteps] = useState([
    {label: 'Processing Your File', completed: false, current: true},
    {label: 'Creating Transcript', completed: false, current: false},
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

  const handleSelectFile = async () => {
    try {
      const result: any = await DocumentPicker.pick({
        type: [DocumentPicker.types.audio],
      });
      const rawUri = result[0].fileCopyUri || result[0].uri;
      const strippedUri = rawUri.replace('file://', '');
      const originalUri = decodeURIComponent(strippedUri);
      const fileExists = await RNFS.exists(originalUri);
      if (!fileExists) {
        throw new Error(
          'Unable to access selected file — even after decoding.',
        );
      }
      const extension = getFileExtension(result[0].name as string);
      const destPath = `${
        RNFS.CachesDirectoryPath
      }/${generateUUID()}.${extension}`;
      await RNFS.copyFile(originalUri, destPath);
      handleUpload({
        ...result[0],
        fileUri: destPath,
      });
      posthog.capture('file_selected', {
        fileType: result[0].type,
        fileSize: result[0].size,
      });
    } catch (err) {
      console.error('Document picker error:', err);
    }
  };

  const getAudioDuration = (filePath: string): Promise<number> => {
    return new Promise(resolve => {
      // Enable playback in silence mode
      Sound.setCategory('Playback');

      // Create a sound object
      const sound = new Sound(filePath, '', error => {
        if (error) {
          console.error('Failed to load the sound', error);
          resolve(0); // Return 0 duration on error
          return;
        }

        // Get duration in seconds
        const duration = sound.getDuration();

        // Release the audio player resource
        sound.release();

        // Resolve with duration in seconds
        resolve(Math.round(duration));
      });
    });
  };

  const handleUpload = async (selectedFile: any) => {
    if (!selectedFile) {
      Alert.alert('No File Selected', 'Please select an audio file to upload.');
      return;
    }

    // Reset processing steps to initial state
    setProcessingSteps([
      {label: 'Processing Your File', completed: false, current: true},
      {label: 'Creating Transcript', completed: false, current: false},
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
        audioPath: selectedFile.fileUri,
        duration: 0, // Will be updated after getting duration
        created_at: new Date().toISOString(),
        progress: 0,
        currentStep: 0,
        steps: [
          {
            label: 'Processing Your File',
            completed: false,
            current: true,
          },
          {label: 'Creating Transcript', completed: false, current: false},
          {label: 'Creating Summary', completed: false, current: false},
          {label: 'Saving Note', completed: false, current: false},
        ],
      }),
    );

    setCurrentProcessingNoteId(processingNoteId);

    try {
      const fileUri = selectedFile.fileUri;
      setProcessingProgress(20);
      let audioDuration = 1;
      try {
        audioDuration = await getAudioDuration(fileUri);
        console.log('Audio duration:', audioDuration, 'seconds');
      } catch (error) {
        console.warn('Could not determine audio duration:', error);
      }
      setProcessingProgress(30);

      const fileName = `${user?.id}/${generateUUID()}.${getFileExtension(
        selectedFile.name,
      )}`;

      const processingResult = await processFileUpload({
        fileUri: fileUri,
        fileName: fileName,
        contentType: selectedFile.type,
        user,
        duration: audioDuration,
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
            '📊 FileUploadScreen setProcessingProgress called with:',
            progress,
          );
          setProcessingProgress(progress);
        },
        NativeAudioSession: NativeAudioSession,
        isLiveActivityEnabled: false, // File upload doesn't use Live Activity
        processingNoteId: processingNoteId,
        generateShareUrls,
        customTitle,
        customVocabulary,
        meetingDescription,
        recordingType: selectedRecordingType,
      });

      if (processingResult.success) {
        console.log(
          '✅ Processing result success, noteId:',
          processingResult.noteId,
        );
        // Progress is already set to 100% in processFileUpload function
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
          "Don't worry your file is saved. We will try and sync it again later.",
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
      console.error('File upload processing error:', error);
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
        'Failed to upload and process file. Please try again.',
      );
    }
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

  // Helper function to get file extension
  const getFileExtension = (filename: string) => {
    return filename.split('.').pop()?.toLowerCase() || '';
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

  const {t} = useTranslation();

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
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
          <Header
            title={t('upload_a_file')}
            titleStyle={styles.headerTitle}
            backIconStyle={styles.headerBackIcon}
            backButtonStyle={styles.headerBackButton}
            showBackButton
            onBackPress={() => navigation.goBack()}
          />

          <ScrollView style={styles.scrollView}>
            <View style={styles.content}>
              <Image source={UploadScreenIcon} style={styles.fileIcon} />

              <Text style={styles.description}>{t('select_an_audio')}</Text>
              <View style={styles.languageSelectorsContainer}>
                <TouchableOpacity
                  style={styles.languageSelector}
                  onPress={() => setIsAudioLanguageModalVisible(true)}>
                  <Image
                    source={LanguageIcon}
                    style={styles.languageSelectorIcon}
                  />
                  <View style={styles.languageSelectorContent}>
                    <Text style={styles.languageLabel}>
                      {t('audio_language')}
                    </Text>
                    <View style={styles.languageValueContainer}>
                      <Text style={styles.languageValue}>
                        {getLanguageName(selectedAudioLanguage)}
                      </Text>
                      <Image source={ChevronIcon} style={styles.chevron} />
                    </View>
                  </View>
                </TouchableOpacity>
                <View style={styles.languageSelectorSeparator} />
                <TouchableOpacity
                  style={styles.languageSelector}
                  onPress={() => setIsSummaryLanguageModalVisible(true)}>
                  <Image
                    source={LanguageIcon}
                    style={styles.languageSelectorIcon}
                  />
                  <View style={styles.languageSelectorContent}>
                    <Text style={styles.languageLabel}>
                      {t('summary_language')}
                    </Text>
                    <View style={styles.languageValueContainer}>
                      <Text style={styles.languageValue}>
                        {getLanguageName(selectedSummaryLanguage)}
                      </Text>
                      <Image source={ChevronIcon} style={styles.chevron} />
                    </View>
                  </View>
                </TouchableOpacity>
                <View style={styles.languageSelectorSeparator} />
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
                <TextInput
                  style={styles.titleInput}
                  placeholder={t('add_a_title')}
                  placeholderTextColor="#999"
                  maxLength={50}
                  value={customTitle}
                  onChangeText={setCustomTitle}
                />
                {/* <View style={styles.meetingDescriptionContainer}>
                  <Text style={styles.meetingDescriptionTitle}>
                    What is Bold Notes recording?
                  </Text>
                  <Text style={styles.meetingDescriptionSubtitle}>
                    Providing additional context will help Bold Notes create
                    higher quality, more accurate summaries.
                  </Text>
                  <TextInput
                    style={styles.meetingDescriptionInput}
                    placeholder="e.g., Weekly team standup, Client presentation, Interview..."
                    placeholderTextColor="#9CA3AF"
                    value={meetingDescription}
                    onChangeText={setMeetingDescription}
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    returnKeyType="done"
                    blurOnSubmit={true}
                  />
                </View> */}
              </View>
            </View>
          </ScrollView>
          <TouchableOpacity
            style={styles.fileButton}
            onPress={handleSelectFile}>
            <Text style={styles.fileButtonText}>{t('select_file')}</Text>
          </TouchableOpacity>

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
        </KeyboardAvoidingView>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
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
    textAlign: 'center',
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
    position: 'absolute',
    zIndex: 100,
    bottom: 80,
    width: '90%',
    alignSelf: 'center',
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
  fileIcon: {
    width: 42,
    height: 50,
    marginBottom: 20,
    marginTop: 40,
  },
  languageSelectorsContainer: {
    width: '100%',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 10,
  },
  languageSelectorSeparator: {
    height: 1,
    backgroundColor: '#EBEAED',
  },
  languageSelectorIcon: {
    width: 40,
    height: 40,
    marginRight: 10,
  },
  languageSelectorContent: {
    flex: 1,
  },
  meetingDescriptionContainer: {
    marginTop: 20,
    width: '100%',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
  },
  meetingDescriptionTitle: {
    fontSize: 16,
    color: '#212636',
    fontFamily: FONTS.MANROPE.MEDIUM,
    marginBottom: 8,
  },
  meetingDescriptionSubtitle: {
    fontSize: 14,
    color: '#757575',
    fontFamily: FONTS.MANROPE.REGULAR,
    marginBottom: 12,
  },
  meetingDescriptionInput: {
    fontSize: 14,
    color: '#212636',
    fontFamily: FONTS.MANROPE.REGULAR,
    lineHeight: 22,
  },
});
