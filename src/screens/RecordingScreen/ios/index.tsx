import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  Animated,
  TouchableOpacity,
  Alert,
  ImageBackground,
  Image,
  ScrollView,
  TextInput,
} from 'react-native';
import Voice from '@react-native-voice/voice';
import AudioRecorderPlayer, {
  AudioSet,
  AVEncoderAudioQualityIOSType,
  AVEncodingOption,
} from 'react-native-audio-recorder-player';
import {useDispatch} from 'react-redux';
import {updateTranscript} from '../../../store/slices/transcriptSlice';
import {addNote} from '../../../store/slices/notesSlice';
import {theme} from '../../../constants/THEME';
import RNFS from 'react-native-fs';
import {useNavigation} from '@react-navigation/native';
import type {RootState} from '../../../store';
import {generateUUID} from '../../../utils/idGenerator';
import {decode} from 'base64-arraybuffer';
import {useSelector} from 'react-redux';
import {checkAuthStatus, supabase} from '../../../lib/supabase';
import {usePostHog} from 'posthog-react-native';
import RecordingBackground from '../../../assets/Background/Recording.png';
import CloseIcon from '../../../assets/Icons/Close.png';
import DownloadIcon from '../../../assets/Icons/Save.png';
import {FONTS} from '../../../constants/fonts';
import Ripple from '../../../components/Ripple';
import ProcessingLoader from '../../../components/ProcessingLoader';
import Header from '../../../components/Header';
import {generateSummary} from '../../../utils/generateGeminiSummary';
import {transcribeText} from '../../../utils/transcriptionGenerator';
import * as Sentry from '@sentry/react-native';
import {incrementNoteCount} from '../../../lib/notes.counthelper';

interface RecordingScreeniOSProps {
  hideHeader?: boolean;
}

export default function RecordingScreeniOS({
  hideHeader = false,
}: RecordingScreeniOSProps) {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const savedTranscript = useSelector(
    (state: RootState) => state.transcript.text,
  );
  const posthog = usePostHog();

  useEffect(() => {
    posthog.capture('page_view', {page: 'Recording Screen'});
  }, [posthog]);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleRecord();
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  const user = useSelector((state: RootState) => state.auth.user);
  const [recording, setRecording] = useState(false);
  const [animation] = useState(new Animated.Value(1));
  const [audioRecorderPlayer] = useState(new AudioRecorderPlayer());
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [processingMessage, setProcessingMessage] = useState('Uploading...');
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [customTitle, setCustomTitle] = useState('');
  const notesLanguage = useSelector(
    (state: RootState) => state.settings.notesLanguage,
  );

  const scrollViewRef = React.useRef<ScrollView>(null);

  useEffect(() => {
    if (scrollViewRef.current && savedTranscript) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({animated: true});
      }, 100);
    }
  }, [savedTranscript]);

  useEffect(() => {
    if (recording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(animation, {
            toValue: 1.3,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(animation, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ]),
      ).start();
    } else {
      Animated.timing(animation, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [recording, animation]);

  // Add this console log to see when recording state changes
  useEffect(() => {
    console.log('Recording state changed:', recording);
  }, [recording]);

  // Get language from Redux
  const language = useSelector((state: RootState) => state.settings.language);

  const startSpeechToText = async () => {
    try {
      // Use the language from Redux
      await Voice.start(language, {
        continuous: true,
        partialResults: true,
      });
    } catch (e) {
      console.error('Error starting Voice:', e);
      Sentry.captureException(e, {
        tags: {
          component: 'recording-screen',
          action: 'start-speech-to-text',
        },
        extra: {
          language,
        },
      });
      if (recording) {
        setTimeout(() => {
          startSpeechToText();
        }, 100);
      }
    }
  };

  const stopSpeechToText = async () => {
    try {
      await Voice.stop();
      await Voice.destroy();
    } catch (e) {
      console.error('Error stopping Voice:', e);
      Sentry.captureException(e, {
        tags: {
          component: 'recording-screen',
          action: 'stop-speech-to-text',
        },
      });
    }
  };

  const handleRecord = async () => {
    // const hasPermission = await requestPermissions();
    // if (!hasPermission) return;

    if (!recording) {
      setRecording(true);
      setIsProcessing(false);
      const timestamp = new Date().getTime();
      const path = Platform.select({
        ios: `recording_${timestamp}.m4a`,
        android: `${RNFS.CachesDirectoryPath}/recording_${timestamp}.mp3`,
      });

      try {
        // Set audio quality options for compression
        const audioOptions: AudioSet = {
          AVEncoderAudioQualityKeyIOS: AVEncoderAudioQualityIOSType.min,
          AVNumberOfChannelsKeyIOS: 1,
          AVFormatIDKeyIOS: AVEncodingOption.aac,
          AVSampleRateKeyIOS: 22050,
          AVEncoderBitRateKeyIOS: 32000,
        };

        audioRecorderPlayer.addRecordBackListener(e => {
          setRecordingDuration(Math.floor(e.currentPosition / 1000));
        });
        await audioRecorderPlayer.startRecorder(path, audioOptions);

        Voice.onSpeechResults = event => {
          const newText = event.value?.[0] || '';
          if (!savedTranscript?.includes(newText)) {
            const updatedTranscript = savedTranscript
              ? `${savedTranscript}\n${newText}`
              : newText;
            dispatch(updateTranscript(updatedTranscript));
          }
        };

        await startSpeechToText();
      } catch (error) {
        console.error('Error starting recording:', error);
        Sentry.captureException(error, {
          tags: {
            component: 'recording-screen',
            action: 'start-recording',
          },
        });
        Alert.alert('Error', 'Failed to start recording. Please try again.');
      }
    } else {
      setRecording(false);

      if (!savedTranscript || savedTranscript.trim().length === 0) {
        Alert.alert(
          'No Speech Detected',
          'No speech was detected during the recording. Please try again.',
        );
        dispatch(updateTranscript(''));
        return;
      }

      setIsProcessing(true);
      setProcessingProgress(10); // Start progress
      setProcessingMessage('Analyzing audio');
      try {
        audioRecorderPlayer.removeRecordBackListener();
        const result = await audioRecorderPlayer.stopRecorder();
        await stopSpeechToText();
        setProcessingProgress(25); // Update progress
        setProcessingMessage('Creating summary of your recording');

        const fileName = `${user?.id}/${generateUUID()}.m4a`;
        setProcessingProgress(40); // Update progress
        setProcessingMessage('Processing audio file');

        // Initialize publicURL as undefined
        let audioPublicUrl;
        try {
          const session = await checkAuthStatus();
          if (!session) {
            console.error('No valid session found');
            Sentry.captureMessage(
              'No valid session found during recording save',
              {
                level: 'error',
                tags: {
                  component: 'recording-screen',
                  action: 'check-auth-status',
                },
              },
            );
            throw new Error('Authentication required');
          }
          setProcessingProgress(50); // Update progress
          setProcessingMessage('Uploading audio file');

          // Try to upload the audio file
          try {
            const audioData = await RNFS.readFile(result, 'base64');

            // Log file size before upload for debugging
            const fileStats = await RNFS.stat(result);
            console.log(
              'Audio file size before upload:',
              fileStats.size / 1024,
              'KB',
            );
            posthog.capture('audio_file_size', {
              size_kb: fileStats.size / 1024,
              duration_seconds: recordingDuration,
            });

            const {error: storageError}: any = await supabase.storage
              .from('audio-recordings')
              .upload(fileName, decode(audioData), {
                contentType: 'audio/m4a',
                cacheControl: '3600',
                upsert: false,
              });

            if (storageError) {
              console.error('Storage error:', storageError);
              Sentry.captureMessage('Storage upload error', {
                level: 'error',
                tags: {
                  component: 'recording-screen',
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
                fileSize: result ? (await RNFS.stat(result)).size : 'unknown',
              });
            } else {
              // Only get the URL if upload was successful
              const {data: publicURL} = supabase.storage
                .from('audio-recordings')
                .getPublicUrl(fileName);

              audioPublicUrl = publicURL.publicUrl;
            }
          } catch (uploadError: any) {
            console.error('Upload error:', uploadError);
            Sentry.captureException(uploadError, {
              tags: {
                component: 'recording-screen',
                action: 'upload-audio',
              },
              extra: {
                fileSize: result ? (await RNFS.stat(result)).size : 'unknown',
              },
            });
            posthog.capture('audio_upload_failed', {
              error: uploadError.message,
              fileSize: result ? (await RNFS.stat(result)).size : 'unknown',
            });
          }

          // Continue with transcription and other processing
          setProcessingProgress(65);
          setProcessingMessage('Creating transcript');

          try {
            const transcription = await transcribeText(audioPublicUrl);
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
            setProcessingMessage('Processing your summary');

            try {
              const summary = await generateSummary(
                transcriptText,
                notesLanguage,
              );
              setProcessingProgress(85);
              setProcessingMessage('Saving your note');

              try {
                const {data: noteData, error: dbError} = await supabase
                  .from('notes')
                  .insert({
                    user_id: session?.user.id,
                    title: customTitle || summary?.heading,
                    text: savedTranscript,
                    summary: summary?.markdown,
                    audio_url: audioPublicUrl,
                    duration: recordingDuration,
                    transcript: finalTranscript,
                  })
                  .select()
                  .single();

                if (dbError) {
                  console.error('Database error:', dbError);
                  Sentry.captureException(dbError, {
                    tags: {
                      component: 'recording-screen',
                      action: 'save-note',
                    },
                  });
                  throw dbError;
                }
                await incrementNoteCount(session?.user.id);
                setProcessingProgress(95);
                setProcessingProgress(95);
                setProcessingMessage('Done');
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
                posthog.capture('note_created', {
                  note_id: noteData.id,
                  note_title: noteData.title,
                  note_duration: noteData.duration,
                  has_audio: !!audioPublicUrl,
                });

                setProcessingProgress(100);

                setTimeout(() => {
                  dispatch(updateTranscript(''));
                  if (hideHeader) {
                    // @ts-ignore
                    navigation.navigate('NoteView', {noteId: noteData.id});
                  } else {
                    // @ts-ignore
                    navigation.replace('NoteView', {noteId: noteData.id});
                  }
                }, 500);
              } catch (dbError) {
                throw dbError;
              }
            } catch (summaryError) {
              throw summaryError;
            }
          } catch (transcriptionError) {
            throw transcriptionError;
          }
        } catch (error) {
          console.error('Upload error:', error);
          Sentry.captureException(error, {
            tags: {
              component: 'recording-screen',
              action: 'process-recording',
            },
          });
          throw error;
        }
      } catch (error) {
        console.error('Full error:', error);
        Sentry.captureException(error, {
          tags: {
            component: 'recording-screen',
            action: 'save-recording',
          },
          extra: {
            recordingDuration,
            hasTranscript: !!savedTranscript,
          },
        });
        setIsProcessing(false);
        setProcessingProgress(0);
        Alert.alert('Error', 'Failed to save recording. Please try again.');
      }
    }
  };

  const handleCancel = async () => {
    Alert.alert(
      'Cancel Recording',
      'Are you sure you want to cancel this recording? All recorded content will be lost.',
      [
        {
          text: 'No, Continue',
          style: 'cancel',
        },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              if (recording) {
                setRecording(false);
                audioRecorderPlayer.removeRecordBackListener();
                await audioRecorderPlayer.stopRecorder();
                await stopSpeechToText();
              }
              dispatch(updateTranscript(''));
              posthog.capture('recording_cancelled', {
                duration: recordingDuration,
              });

              // Navigate back
              navigation.goBack();
            } catch (error) {
              console.error('Error cancelling recording:', error);
            }
          },
        },
      ],
    );
  };

  return (
    <>
      {isProcessing ? (
        <ProcessingLoader
          progress={processingProgress}
          message={processingMessage}
        />
      ) : (
        <ImageBackground source={RecordingBackground} style={styles.container}>
          <Header
            title="Recording Started"
            onBackPress={() => handleCancel()}
            disabled={isProcessing}
            showRightComponent={false}
          />
          <View style={styles.rippleContainer}>
            <Ripple isActive={recording} />
          </View>

          {/* Transcription Card - now with fixed height and centered */}
          <View style={styles.transcriptionCardContainer}>
            <View style={styles.transcriptionCard}>
              <TextInput
                style={styles.headingInput}
                placeholder="Add a title for your recording..."
                placeholderTextColor="#999"
                maxLength={50}
                value={customTitle}
                onChangeText={setCustomTitle}
              />
              <View style={styles.divider} />
              <ScrollView
                ref={scrollViewRef}
                style={styles.transcriptionScrollView}
                contentContainerStyle={styles.transcriptionScrollContent}>
                <Text style={styles.transcriptionText}>
                  {savedTranscript ||
                    'Your transcription will appear here as you speak...'}
                </Text>
              </ScrollView>
            </View>
          </View>

          {/* Timer display - moved closer to buttons */}
          <View style={styles.timerContainer}>
            <Text style={styles.timerText}>
              {formatTime(recordingDuration)}
            </Text>
          </View>

          {/* Bottom buttons */}
          <View style={styles.bottomContainer}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleCancel}
              disabled={isProcessing}>
              <Image source={CloseIcon} style={styles.buttonIcon} />
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleRecord}
              disabled={isProcessing}>
              <Image source={DownloadIcon} style={styles.buttonIcon} />
              <Text style={styles.saveButtonText}>Save</Text>
            </TouchableOpacity>
          </View>

          {/* <TabSelector
            tabs={[
              {id: 'voice', label: 'Voice'},
              {id: 'text', label: 'Text'},
            ]}
            activeTab={activeTab}
            onTabChange={setActiveTab}
          /> */}

          {/* <View style={styles.contentContainer}>
            {isProcessing ? (
              <View style={styles.loaderOverlay}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={styles.loaderText}>
                  Processing and generating summary...
                </Text>
              </View>
            ) : activeTab === 'voice' ? (
              <View style={styles.emptyStateContainer}>
                <TouchableOpacity
                  onPress={handleRecord}
                  style={styles.recordButton}
                  disabled={isProcessing}>
                  <Animated.View
                    style={[
                      styles.recordButtonInner,
                      {
                        transform: [{scale: animation}],
                        backgroundColor: buttonBackgroundColor,
                      },
                    ]}>
                    <Icon
                      name={recording ? 'microphone' : 'microphone-outline'}
                      size={40}
                      color="white"
                    />
                  </Animated.View>
                </TouchableOpacity>
                <Text style={styles.emptyStateText}>
                  {recording ? 'Recording...' : 'Tap to start recording'}
                </Text>
              </View>
            ) : (
              <TextInputComponent
                onSubmit={handleTextSubmit}
                isProcessing={isProcessing}
              />
            )}
          </View> */}
        </ImageBackground>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 60,
    paddingBottom: 10,
    zIndex: 100,
  },
  rippleContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: -250,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 0,
  },
  headerTitle: {
    fontSize: 18,
    color: '#FFF',
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontWeight: '500',
  },
  backIcon: {
    width: 24,
    height: 24,
  },
  backButton: {
    padding: 12,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10,
  },
  headerSpacer: {
    width: 48,
    height: 24,
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recordButton: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  recordButtonInner: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyStateContainer: {
    alignItems: 'center',
  },
  emptyStateText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  loaderOverlay: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loaderText: {
    marginTop: 16,
    fontSize: 16,
    color: theme.colors.primary,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  timerContainer: {
    position: 'absolute',
    bottom: 140,
    alignSelf: 'center',
  },
  timerText: {
    fontSize: 32,
    color: '#FFFFFF',
    fontFamily: FONTS.MANROPE.BOLD,
  },
  bottomContainer: {
    position: 'absolute',
    bottom: 40,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F9F9F920',
    borderRadius: 16,
    overflow: 'hidden',
    padding: 10,
    borderWidth: 2.22,
    borderColor: '#FFFFFF10',
  },
  cancelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    paddingHorizontal: 25,
    flex: 1,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4CAF50',
    paddingVertical: 15,
    paddingHorizontal: 25,
    flex: 1,
    borderRadius: 20,
  },
  buttonIcon: {
    width: 24,
    height: 24,
    marginRight: 8,
    tintColor: '#FFFFFF',
  },
  cancelButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  transcriptionCardContainer: {
    position: 'absolute',
    top: '20%', // Position it in the middle of the screen
    left: 20,
    right: 20,
    height: 400, // Fixed height
  },
  transcriptionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    height: '100%', // Take full height of container
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#21263610',
  },
  headingInput: {
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontSize: 14,
    color: '#4E4E4E',
    paddingHorizontal: 12,
    paddingVertical: 15,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E1E1E1',
    borderRadius: 12,
  },
  divider: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginVertical: 8,
  },
  transcriptionScrollView: {
    flex: 1,
  },
  transcriptionScrollContent: {
    flexGrow: 1,
  },
  transcriptionText: {
    fontFamily: FONTS.MANROPE.REGULAR,
    fontSize: 16,
    color: '#333',
    lineHeight: 24,
  },
});

// Helper function to format time (MM:SS)
const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`;
};
