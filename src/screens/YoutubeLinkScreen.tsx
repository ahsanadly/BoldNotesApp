import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
  Platform,
  KeyboardAvoidingView,
  Image,
  Clipboard,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigation } from '@react-navigation/native';
import RNFS from 'react-native-fs';
import { decode } from 'base64-arraybuffer';
import { usePostHog } from 'posthog-react-native';
import * as Sentry from '@sentry/react-native';
import Sound from 'react-native-sound';
import { addNote } from '../store/slices/notesSlice';
import {
  checkAuthStatus,
  supabase,
  sendNoteEmailWithLoops,
} from '../lib/supabase';
import { generateUUID } from '../utils/idGenerator';
import { generateSummary } from '../utils/generateGeminiSummary';
import { transcribeText } from '../utils/transcriptionGenerator';
import { incrementNoteCount, checkNoteCount } from '../lib/notes.counthelper';
import type { RootState } from '../store';
import Header from '../components/Header';
import ProcessingLoader from '../components/ProcessingLoader';
import { FONTS } from '../constants/fonts';
import LanguageSelector from '../components/LanguageSelector';
import { theme } from '../constants/THEME';
import { YOUTUBE_API_KEY, SHARE_WEBSITE_URL } from '../constants/API_KEYS';
import { useTranslation } from 'react-i18next';
import appsFlyer from 'react-native-appsflyer';
import { CustomerIO } from 'customerio-reactnative';
import YoutubeIcon from '../assets/Icons/Youtube.png';
import CopyIcon from '../assets/Icons/Copy.png';
import WarningIcon from '../assets/Icons/Warning.png';

export default function YoutubeLinkScreen() {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const posthog = usePostHog();
  const user = useSelector((state: RootState) => state.auth.user);
  const language = useSelector((state: RootState) => state.settings.language);
  const notesLanguage = useSelector(
    (state: RootState) => state.settings.notesLanguage,
  );
  const { t } = useTranslation();
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [isAudioLanguageModalVisible, setIsAudioLanguageModalVisible] =
    useState(false);
  const [isSummaryLanguageModalVisible, setIsSummaryLanguageModalVisible] =
    useState(false);
  const [selectedAudioLanguage, setSelectedAudioLanguage] = useState(language);
  const [selectedSummaryLanguage, setSelectedSummaryLanguage] =
    useState(notesLanguage);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const { email, name } = useSelector((state: RootState) => state.auth.user);

  // Add processing steps state
  const [processingSteps, setProcessingSteps] = useState([
    { label: 'Processing Your File', completed: false, current: true },
    { label: 'Creating Transcript', completed: false, current: false },
    { label: 'Creating Summary', completed: false, current: false },
    { label: 'Saving Note', completed: false, current: false },
  ]);

  // Add function to update processing steps
  const updateProcessingStep = (stepIndex: number) => {
    setProcessingSteps(prevSteps => {
      return prevSteps.map((step, index) => {
        if (index < stepIndex) {
          // Previous steps are completed
          return { ...step, completed: true, current: false };
        } else if (index === stepIndex) {
          // Current step is active but not completed
          return { ...step, completed: false, current: true };
        } else {
          // Future steps are neither completed nor current
          return { ...step, completed: false, current: false };
        }
      });
    });
  };

  const handleAudioLanguageChange = (newLanguage: string) => {
    setSelectedAudioLanguage(newLanguage);
    setIsAudioLanguageModalVisible(false);
  };

  const handleSummaryLanguageChange = (newLanguage: string) => {
    setSelectedSummaryLanguage(newLanguage);
    setIsSummaryLanguageModalVisible(false);
  };

  const extractVideoId = (url: string) => {
    const regExp =
      /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
  };

  const fetchYoutubeTranscript = async (videoId: string) => {
    try {
      const response = await fetch(
        `https://api.supadata.ai/v1/youtube/transcript?videoId=${videoId}`,
        {
          headers: {
            'X-API-Key': YOUTUBE_API_KEY,
          },
        },
      );

      if (!response.ok) {
        throw new Error('Failed to fetch transcript');
      }

      const data = await response.json();
      return data.content;
    } catch (error) {
      console.error('Error fetching transcript:', error);
      throw error;
    }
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

    setIsProcessing(true);
    setProcessingProgress(10);

    try {
      // Reset processing steps
      setProcessingSteps([
        { label: 'Fetching Transcript', completed: false, current: true },
        { label: 'Creating Summary', completed: false, current: false },
        { label: 'Saving Note', completed: false, current: false },
      ]);

      // Fetch transcript
      const transcriptData = await fetchYoutubeTranscript(videoId);
      if (!transcriptData) {
        Alert.alert('Invalid Video', 'This video does not have a transcript');
        return;
      }
      setProcessingProgress(40);

      // Format transcript text
      const transcriptText = transcriptData
        .map((item: any) => item.text)
        .join('\n\n');

      // Format transcript for storage
      const formattedTranscript = transcriptData.map((item: any) => ({
        text: item.text,
        speaker: 'Speaker 1',
        offset: item.offset,
        duration: item.duration,
      }));

      setProcessingProgress(60);
      updateProcessingStep(1);

      // Generate summary
      const summary = await generateSummary(
        transcriptText,
        selectedSummaryLanguage,
      );
      setProcessingProgress(80);
      updateProcessingStep(2);

      // Save to database
      const session = await checkAuthStatus();
      if (!session) {
        throw new Error('Authentication required');
      }

      const { data: noteData, error: dbError } = await supabase
        .from('notes')
        .insert({
          user_id: session?.user.id,
          title: summary?.heading,
          text: '',
          summary: summary?.markdown,
          duration: 0, // Convert to seconds
          transcript: formattedTranscript,
          youtube_url: youtubeUrl, // <-- Add this line
        })
        .select()
        .single();

      if (dbError) {
        throw dbError;
      }

      const noteCount = await checkNoteCount(session?.user.id);
      CustomerIO.track('recording_added', {
        recording_count: noteCount ? noteCount + 1 : 1,
        id: noteData.id,
      });
      CustomerIO.setProfileAttributes({
        recording_count: noteCount ? noteCount + 1 : 1,
      });
      posthog.identify(session?.user.id, {
        recording_count: noteCount ? noteCount + 1 : 1,
      });
      await incrementNoteCount(session?.user.id);
      await sendNoteEmailWithLoops(
        email ?? '',
        SHARE_WEBSITE_URL + noteData.id,
        name ?? '',
        noteData.title,
        summary?.markdown,
      );
      dispatch(
        addNote({
          id: noteData.id,
          title: noteData.title,
          text: noteData.text,
          created_at: noteData.created_at,
          duration: noteData.duration,
          summary: noteData.summary,
          transcript: formattedTranscript,
        }),
      );

      posthog.capture('note_created_from_youtube', {
        note_id: noteData.id,
        note_title: noteData.title,
        video_id: videoId,
      });

      setProcessingProgress(100);

      // Navigate to note view
      setTimeout(() => {
        navigation.replace('NoteView', { noteId: noteData.id });
      }, 500);
    } catch (error) {
      console.error('Error processing YouTube video:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'youtube-link-screen',
          action: 'process-youtube',
        },
      });
      Alert.alert('Error', 'Failed to process YouTube video');
    } finally {
      setIsProcessing(false);
      setProcessingProgress(0);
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

  return (
    <>
      {isProcessing ? (
        <ProcessingLoader
          progress={processingProgress}
          steps={processingSteps}
          subMessage="Longer videos may take a few minutes to process, please do not close the app!"
        />
      ) : (
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
          <Header
            title={t('youtube_notes')}
            titleStyle={styles.headerTitle}
            backIconStyle={styles.headerBackIcon}
            backButtonStyle={styles.headerBackButton}
            showBackButton
            onBackPress={() => navigation.goBack()}
          />

          <ScrollView style={styles.scrollView}>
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
                  onPress={handleCopyUrl}
                  style={styles.copyIconContainer}>
                  <Text style={styles.copyIconText}>Paste from clipboard</Text>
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
          <TouchableOpacity
            style={styles.fileButton}
            onPress={handleYoutubeProcess}>
            <Text style={styles.fileButtonText}>{t('summarize_video')}</Text>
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
    height: '100%',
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
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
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
    fontSize: 20,
    color: '#212636',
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
});
