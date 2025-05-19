import React, {useState} from 'react';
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
} from 'react-native';
import {useDispatch, useSelector} from 'react-redux';
import {useNavigation} from '@react-navigation/native';
import * as DocumentPicker from '@react-native-documents/picker';
import RNFS from 'react-native-fs';
import {decode} from 'base64-arraybuffer';
import {usePostHog} from 'posthog-react-native';
import * as Sentry from '@sentry/react-native';
import Sound from 'react-native-sound';
import {addNote} from '../store/slices/notesSlice';
import {checkAuthStatus, supabase} from '../lib/supabase';
import {generateUUID} from '../utils/idGenerator';
import {generateSummary} from '../utils/generateGeminiSummary';
import {transcribeText} from '../utils/transcriptionGenerator';
import {incrementNoteCount} from '../lib/notes.counthelper';
import type {RootState} from '../store';
import Header from '../components/Header';
import ProcessingLoader from '../components/ProcessingLoader';
import {FONTS} from '../constants/fonts';
import LanguageSelector from '../components/LanguageSelector';
import {theme} from '../constants/THEME';

export default function YoutubeLinkScreen() {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const posthog = usePostHog();
  const user = useSelector((state: RootState) => state.auth.user);
  const language = useSelector((state: RootState) => state.settings.language);
  const notesLanguage = useSelector(
    (state: RootState) => state.settings.notesLanguage,
  );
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

  // Add processing steps state
  const [processingSteps, setProcessingSteps] = useState([
    {label: 'Processing Your File', completed: false, current: true},
    {label: 'Creating Transcript', completed: false, current: false},
    {label: 'Creating Summary', completed: false, current: false},
    {label: 'Saving Notes', completed: false, current: false},
  ]);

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
      Alert.alert('File Error', 'Unable to process selected file. Try again.');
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
      {label: 'Saving Notes', completed: false, current: false},
    ]);

    setIsProcessing(true);
    setProcessingProgress(10);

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
      let audioPublicUrl;
      try {
        const session = await checkAuthStatus();
        if (!session) {
          console.error('No valid session found');
          Sentry.captureMessage('No valid session found during file upload', {
            level: 'error',
            tags: {
              component: 'file-upload-screen',
              action: 'check-auth-status',
            },
          });
          throw new Error('Authentication required');
        }

        setProcessingProgress(40);

        // Read the file as base64
        const audioData = await RNFS.readFile(fileUri, 'base64');

        // Log file size before upload for debugging
        const fileStats = await RNFS.stat(fileUri);
        console.log(
          'Audio file size before upload:',
          fileStats.size / 1024,
          'KB',
        );

        setProcessingProgress(50);

        const {error: storageError}: any = await supabase.storage
          .from('audio-recordings')
          .upload(fileName, decode(audioData), {
            contentType: selectedFile.type,
            cacheControl: '3600',
            upsert: false,
          });

        if (storageError) {
          console.error('Storage error:', storageError);
          Sentry.captureMessage('Storage upload error', {
            level: 'error',
            tags: {
              component: 'file-upload-screen',
              action: 'upload-audio',
            },
            extra: {
              error: storageError.message,
              statusCode: storageError.statusCode,
              fileSize: fileStats.size,
            },
          });
          posthog.capture('audio_upload_failed', {
            error: storageError.message,
            statusCode: storageError.statusCode,
            fileSize: fileStats.size,
          });
          throw storageError;
        }
        posthog.capture('audio_file_size', {
          size_kb: fileStats.size / 1024,
          file_name: selectedFile.name,
        });

        // Get the public URL if upload was successful
        const {data: publicURL} = supabase.storage
          .from('audio-recordings')
          .getPublicUrl(fileName);

        posthog.capture('audio_upload_success', {
          url: publicURL.publicUrl,
        });

        audioPublicUrl = publicURL.publicUrl;

        setProcessingProgress(60);
        updateProcessingStep(1); // Move to transcript step

        // Transcribe the audio
        const transcription = await transcribeText(
          audioPublicUrl,
          // selectedAudioLanguage,
        );
        let finalTranscript = [];

        if (
          transcription &&
          transcription.utterances &&
          transcription.utterances.length > 0
        ) {
          finalTranscript = transcription.utterances.map((item: any) => {
            return {
              text: item.text,
              speaker: item.speaker,
            };
          });
        }

        const transcriptText = finalTranscript
          .map((u: any) => `Speaker ${u.speaker}: ${u.text}`)
          .join('\n\n');

        setProcessingProgress(75);
        updateProcessingStep(2); // Move to summary step

        // Generate summary
        const summary = await generateSummary(
          transcriptText,
          selectedSummaryLanguage,
        );

        setProcessingProgress(85);
        updateProcessingStep(3); // Move to saving step

        // Save the note to the database
        const {data: noteData, error: dbError} = await supabase
          .from('notes')
          .insert({
            user_id: session?.user.id,
            title: summary?.heading,
            text: transcriptText,
            summary: summary?.markdown,
            audio_url: audioPublicUrl,
            duration: audioDuration,
            transcript: finalTranscript,
          })
          .select()
          .single();

        if (dbError) {
          console.error('Database error:', dbError);
          Sentry.captureException(dbError, {
            tags: {
              component: 'file-upload-screen',
              action: 'save-note',
            },
          });
          throw dbError;
        }

        await incrementNoteCount(session?.user.id);

        setProcessingProgress(95);

        // Add the note to Redux store
        dispatch(
          addNote({
            id: noteData.id,
            title: noteData.title,
            text: noteData.text,
            audio_url: audioPublicUrl,
            created_at: noteData.created_at,
            duration: noteData.duration,
            summary: noteData.summary,
            transcript: finalTranscript,
          }),
        );

        posthog.capture('note_created_from_upload', {
          note_id: noteData.id,
          note_title: noteData.title,
          has_audio: !!audioPublicUrl,
        });

        setProcessingProgress(100);

        // Navigate to the note view after a short delay
        setTimeout(() => {
          // @ts-ignore
          navigation.replace('NoteView', {noteId: noteData.id});
        }, 500);
      } catch (error) {
        console.error('Upload process error:', error);
        Sentry.captureException(error, {
          tags: {
            component: 'file-upload-screen',
            action: 'process-file',
          },
        });
        throw error;
      }
    } catch (error) {
      console.error('Full error:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'file-upload-screen',
          action: 'upload-file',
        },
      });
      setIsProcessing(false);
      setProcessingProgress(0);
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
            'X-API-Key':
              'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiIsImtpZCI6IjEifQ.eyJpc3MiOiJuYWRsZXMiLCJpYXQiOiIxNzQ3Njg5MjE0IiwicHVycG9zZSI6ImFwaV9hdXRoZW50aWNhdGlvbiIsInN1YiI6ImUxZDJhYzRlZTQ0NDQ4MzJhYjljOWQ2MWU3ZGVjMjQ3In0.r69Otnjxf5nJ9gLc54uG4UVcobyi8lFrWAT9dq1Xoys',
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
        {label: 'Fetching Transcript', completed: false, current: true},
        {label: 'Creating Summary', completed: false, current: false},
        {label: 'Saving Notes', completed: false, current: false},
      ]);

      // Fetch transcript
      const transcriptData = await fetchYoutubeTranscript(videoId);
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

      const {data: noteData, error: dbError} = await supabase
        .from('notes')
        .insert({
          user_id: session?.user.id,
          title: summary?.heading,
          text: '',
          summary: summary?.markdown,
          duration: 0, // Convert to seconds
          transcript: [],
        })
        .select()
        .single();

      if (dbError) {
        throw dbError;
      }

      await incrementNoteCount(session?.user.id);

      // Add to Redux store
      dispatch(
        addNote({
          id: noteData.id,
          title: noteData.title,
          text: noteData.text,
          created_at: noteData.created_at,
          duration: noteData.duration,
          summary: noteData.summary,
          transcript: [],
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
        navigation.replace('NoteView', {noteId: noteData.id});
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

  return (
    <>
      {isProcessing ? (
        <ProcessingLoader
          progress={processingProgress}
          steps={processingSteps}
          subMessage="You can leave the app open, we will notify you when the analysis is done"
        />
      ) : (
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
          <Header
            title="Youtube Video Notes"
            titleStyle={styles.headerTitle}
            backIconStyle={styles.headerBackIcon}
            backButtonStyle={styles.headerBackButton}
            showBackButton
            onBackPress={() => navigation.goBack()}
          />

          <ScrollView style={styles.scrollView}>
            <View style={styles.content}>
              <Text style={styles.description}>
                Paste a link to a Youtube video
              </Text>
              <TextInput
                style={styles.titleInput}
                placeholder="Youtube Link (https://www.youtube.com/watch?v=...)"
                placeholderTextColor="#999"
                maxLength={100}
                value={youtubeUrl}
                onChangeText={setYoutubeUrl}
              />
              <Text style={styles.descriptionFaded}>
                Youtube Shorts, Live, private and unlisted videos are not
                supported.
              </Text>
              <TouchableOpacity
                style={styles.fileButton}
                onPress={handleYoutubeProcess}>
                <Text style={styles.fileButtonText}>Summarize Video</Text>
              </TouchableOpacity>

              {/* Display selected file */}
              {/* {selectedFile && (
                <View style={styles.selectedFileContainer}>
                  <Text style={styles.selectedFileLabel}>Selected File:</Text>
                  <Text style={styles.selectedFileName}>
                    {selectedFile.name}
                  </Text>
                  <Text style={styles.selectedFileSize}>
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                  </Text>
                </View>
              )} */}

              {/* Custom Title Input */}

              {/* Upload Button */}
              {/* <TouchableOpacity
                style={[
                  styles.uploadButton,
                  !selectedFile && styles.uploadButtonDisabled,
                ]}
                onPress={handleUpload}
                disabled={!selectedFile}>
                <Text style={styles.uploadButtonText}>Upload and Process</Text>
              </TouchableOpacity> */}
            </View>
          </ScrollView>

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
    backgroundColor: '#FFFFFF',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  description: {
    fontSize: 16,
    color: '#212636',
    marginBottom: 24,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  descriptionFaded: {
    fontSize: 12,
    color: '#757575',
    marginBottom: 24,
    fontFamily: FONTS.MANROPE.REGULAR,
    textAlign: 'center',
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
    backgroundColor: theme.button.background,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginBottom: 20,
  },
  fileButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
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
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    marginBottom: 24,
  },
  uploadButton: {
    backgroundColor: '#4CAF50',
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
    tintColor: '#000',
  },
  headerBackButton: {
    backgroundColor: theme.button.text,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
});
