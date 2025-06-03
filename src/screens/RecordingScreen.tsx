import React, {useState, useEffect, useRef} from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  TouchableOpacity,
  Alert,
  Image,
  ScrollView,
  AppState,
  Dimensions,
  PermissionsAndroid,
  Linking,
} from 'react-native';
import Voice from '@react-native-voice/voice';
import AudioRecorderPlayer, {
  AudioSet,
  AVEncoderAudioQualityIOSType,
  AVEncodingOption,
} from 'react-native-audio-recorder-player';
import {useDispatch} from 'react-redux';
import {
  updateTranscript,
  addTranscriptSegment,
  clearTranscript,
} from '../store/slices/transcriptSlice';
import {addNote} from '../store/slices/notesSlice';
import {addLocalNote} from '../store/slices/localNotesSlice';
import {theme} from '../constants/THEME';
import RNFS from 'react-native-fs';
import {useNavigation} from '@react-navigation/native';
import type {RootState} from '../store';
import {generateUUID} from '../utils/idGenerator';
import {decode} from 'base64-arraybuffer';
import {useSelector} from 'react-redux';
import {
  checkAuthStatus,
  supabase,
  sendNoteEmailWithLoops,
} from '../lib/supabase';
import {usePostHog} from 'posthog-react-native';
import DownloadIcon from '../assets/Icons/Save.png';
import {FONTS} from '../constants/fonts';
import ProcessingLoader from '../components/ProcessingLoader';
import Header from '../components/Header';
import {generateSummary} from '../utils/generateGeminiSummary';
import {transcribeText} from '../utils/transcriptionGenerator';
import * as Sentry from '@sentry/react-native';
import {checkNoteCount, incrementNoteCount} from '../lib/notes.counthelper';
import {SHARE_WEBSITE_URL} from '../constants/API_KEYS';
import {CustomerIO} from 'customerio-reactnative';
import {AppEventsLogger} from 'react-native-fbsdk-next';
import {useTranslation} from 'react-i18next';
import LogoHeader from '../components/Header/LogoHeader';
import StartRecording from '../assets/Icons/Record.png';
import PauseRecording from '../assets/Icons/Pause.png';
import RecordingSettingsBar from '../components/RecordingSettingsBar';
import appsFlyer from 'react-native-appsflyer';
import LottieView from 'lottie-react-native';
import VoiceRecording from '../assets/Animations/VoiceRecording.json';
import IdleState from '../assets/Animations/IdleState.json';
import {check, PERMISSIONS, request, RESULTS} from 'react-native-permissions';

interface RecordingScreeniOSProps {
  hideHeader?: boolean;
}

export default function RecordingScreen({
  hideHeader = false,
}: RecordingScreeniOSProps) {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const savedTranscript = useSelector(
    (state: RootState) => state.transcript.text,
  );
  const transcriptArray = useSelector(
    (state: RootState) => state.transcript.segments,
  );
  const animationRef = useRef<LottieView>(null);

  const posthog = usePostHog();
  const {t} = useTranslation();

  const [hasPermissions, setHasPermissions] = useState<boolean | null>(null);

  useEffect(() => {
    if (hasPermissions === true) {
      const timer = setTimeout(() => {
        handleRecord();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [hasPermissions]);

  useEffect(() => {
    animationRef.current?.play();
  }, []);

  const user = useSelector((state: RootState) => state.auth.user);
  const [recording, setRecording] = useState(false);
  const [audioRecorderPlayer] = useState(new AudioRecorderPlayer());
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [customTitle, setCustomTitle] = useState('');
  const notesLanguage = useSelector(
    (state: RootState) => state.settings.notesLanguage,
  );
  const {email, name} = useSelector((state: RootState) => state.auth.user);
  const scrollViewRef = React.useRef<ScrollView>(null);
  const [paused, setPaused] = useState(false);
  const language = useSelector((state: RootState) => state.settings.language);
  const isPausedRef = React.useRef(false);
  const showAppLogo = useSelector(
    (state: RootState) => state.settings.showAppLogo,
  );
  const [processingSteps, setProcessingSteps] = useState([
    {label: 'Processing Your Recording', completed: false, current: true},
    {label: 'Creating Transcript', completed: false, current: false},
    {label: 'Creating Summary', completed: false, current: false},
    {label: 'Saving Note', completed: false, current: false},
  ]);

  const updateProcessingStep = (stepIndex: number) => {
    setProcessingSteps(prevSteps => {
      return prevSteps.map((step, index) => {
        if (index < stepIndex) {
          return {...step, completed: true, current: false};
        } else if (index === stepIndex) {
          return {...step, completed: false, current: true};
        } else {
          return {...step, completed: false, current: false};
        }
      });
    });
  };

  useEffect(() => {
    if (scrollViewRef.current && savedTranscript) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({animated: true});
      }, 100);
    }
  }, [savedTranscript]);

  const handlePauseStateChange = (newPausedState: boolean) => {
    setPaused(newPausedState);
    isPausedRef.current = newPausedState;
  };

  useEffect(() => {
    if (!recording) return;

    Voice.onSpeechResults = event => {
      // Only update transcript if not paused
      if (!isPausedRef.current) {
        const newText = event.value?.[0] || '';
        if (!savedTranscript?.includes(newText)) {
          const updatedTranscript = savedTranscript
            ? `${savedTranscript}\n${newText}`
            : newText;
          dispatch(updateTranscript(updatedTranscript));
        }
      }
    };

    // Clean up
    return () => {
      Voice.onSpeechResults = undefined;
    };
  }, [recording, savedTranscript, dispatch]);

  const startSpeechToText = async () => {
    try {
      animationRef.current?.play();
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
    if (!hasPermissions) {
      return;
    }

    if (!recording) {
      setRecording(true);
      setIsProcessing(false);
      const timestamp = new Date().getTime();
      const path = Platform.select({
        ios: `recording_${timestamp}.m4a`,
        android: `${RNFS.CachesDirectoryPath}/recording_${timestamp}.mp3`,
      });
      try {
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
      animationRef.current?.pause();
      if (
        transcriptArray.length === 0 &&
        (!savedTranscript || savedTranscript.trim() === '')
      ) {
        Alert.alert(t('no_speech_detected'), t('no_speech_detected_message'));
        await cleanupRecording();
        return;
      }
      if (savedTranscript && savedTranscript.trim() !== '') {
        dispatch(addTranscriptSegment(savedTranscript));
      }
      setProcessingSteps([
        {label: 'Processing Your Recording', completed: false, current: true},
        {label: 'Creating Transcript', completed: false, current: false},
        {label: 'Creating Summary', completed: false, current: false},
        {label: 'Saving Note', completed: false, current: false},
      ]);
      setIsProcessing(true);
      setProcessingProgress(10);
      let localAudioPath = '';
      let localTranscript = savedTranscript;
      let localSummary = '';
      let localTitle = customTitle;
      let localTranscriptionData: any[] = [];
      let noteId = generateUUID();
      try {
        audioRecorderPlayer.removeRecordBackListener();
        const result = await audioRecorderPlayer.stopRecorder();
        localAudioPath = result;
        await stopSpeechToText();
        setProcessingProgress(25);
        const fileName = `${user?.id}/${noteId}.m4a`;
        setProcessingProgress(40);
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
          setProcessingProgress(50);
          try {
            const audioData = await RNFS.readFile(result, 'base64');
            const fileStats = await RNFS.stat(result);
            console.log(
              'Audio file size before upload:',
              fileStats.size / 1024,
              'KB',
            );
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
              AppEventsLogger.logEvent('audio_upload_failed', {
                error: storageError.message,
                statusCode: storageError.statusCode,
                fileSize: result ? (await RNFS.stat(result)).size : 'unknown',
              });
              throw storageError; // Throw to trigger local saving
            } else {
              posthog.capture('audio_file_size', {
                size_kb: fileStats.size / 1024,
                duration_seconds: recordingDuration,
              });
              AppEventsLogger.logEvent('audio_file_size', {
                size_kb: fileStats.size / 1024,
                duration_seconds: recordingDuration,
              });
              const {data: publicURL} = supabase.storage
                .from('audio-recordings')
                .getPublicUrl(fileName);
              posthog.capture('audio_upload_success', {
                url: publicURL.publicUrl,
              });
              AppEventsLogger.logEvent('audio_upload_success', {
                url: publicURL.publicUrl,
              });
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
            AppEventsLogger.logEvent('audio_upload_failed', {
              error: uploadError.message,
              fileSize: result ? (await RNFS.stat(result)).size : 'unknown',
            });
            throw uploadError; // Throw to trigger local saving
          }
          setProcessingProgress(65);
          updateProcessingStep(1);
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
              localTranscriptionData = finalTranscript;
            }
            const transcriptText = finalTranscript
              .map((u: any) => `Speaker ${u.speaker}: ${u.text}`)
              .join('\n\n');
            setProcessingProgress(75);
            updateProcessingStep(2);
            try {
              const summary = await generateSummary(
                transcriptText,
                notesLanguage,
              );
              localSummary = summary?.markdown || '';
              localTitle = customTitle || summary?.heading || 'Untitled Note';
              setProcessingProgress(85);
              updateProcessingStep(3);
              try {
                const {data: noteData, error: dbError} = await supabase
                  .from('notes')
                  .insert({
                    user_id: session?.user.id,
                    title: localTitle,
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
                await sendNoteEmailWithLoops(
                  email ?? '',
                  SHARE_WEBSITE_URL + noteData.id,
                  name ?? '',
                  localTitle,
                  summary?.markdown,
                );
                dispatch(
                  addNote({
                    id: noteData.id,
                    title: localTitle,
                    text: savedTranscript,
                    summary: summary?.markdown,
                    audio_url: audioPublicUrl,
                    created_at: noteData.created_at,
                    duration: recordingDuration,
                    transcript: finalTranscript,
                  }),
                );
                const noteCount = await checkNoteCount(session?.user.id);
                CustomerIO.track('recording_added', {
                  recording_count: noteCount ? noteCount + 1 : 1,
                  id: noteData.id,
                });
                appsFlyer.logEvent('recording_added', {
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
                setProcessingProgress(95);
                setTimeout(() => {
                  dispatch(clearTranscript());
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
      } catch (error: any) {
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
        // Save the note locally when there's an error
        try {
          // Copy the audio file to app documents directory for persistence
          const persistentPath = `${RNFS.DocumentDirectoryPath}/offline_recordings/${noteId}.m4a`;
          const dirPath = `${RNFS.DocumentDirectoryPath}/offline_recordings`;
          // Create directory if it doesn't exist
          const dirExists = await RNFS.exists(dirPath);
          if (!dirExists) {
            await RNFS.mkdir(dirPath);
          }
          // Copy the file if it exists
          if (localAudioPath && (await RNFS.exists(localAudioPath))) {
            await RNFS.copyFile(localAudioPath, persistentPath);
          }
          // Create local note object
          const localNote = {
            id: noteId,
            title: localTitle || '',
            text: localTranscript,
            summary: localSummary,
            audio_path: persistentPath,
            created_at: new Date().toISOString(),
            duration: recordingDuration,
            transcript: localTranscriptionData,
            synced: false,
          };
          // Dispatch to Redux store
          dispatch(addLocalNote(localNote));
          posthog.capture('note_saved_locally', {
            note_id: noteId,
            error_type: error?.message,
          });
          AppEventsLogger.logEvent('note_saved_locally', {
            note_id: noteId,
            error_type: error?.message,
          });
          setIsProcessing(false);
          setProcessingProgress(0);
          Alert.alert(t('connection_issue'), t('note_saved_locally_message'), [
            {
              text: t('ok'),
              onPress: () => {
                dispatch(updateTranscript(''));
                dispatch(clearTranscript());
                navigation.goBack();
              },
            },
          ]);
        } catch (localSaveError) {
          console.error('Error saving locally:', localSaveError);
          Sentry.captureException(localSaveError, {
            tags: {
              component: 'recording-screen',
              action: 'save-local-recording',
            },
          });
          setIsProcessing(false);
          setProcessingProgress(0);
          Alert.alert('Error', 'Failed to save recording. Please try again.');
        }
      }
    }
  };

  const cleanupRecording = async () => {
    try {
      if (recording) {
        setRecording(false);
        audioRecorderPlayer.removeRecordBackListener();
        await audioRecorderPlayer.stopRecorder();
        await stopSpeechToText();
      }
      // Additional cleanup
      await Voice.destroy();
      await audioRecorderPlayer.stopRecorder();
      dispatch(updateTranscript(''));
      dispatch(clearTranscript());
    } catch (error) {
      console.error('Error during cleanup:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'recording-screen',
          action: 'cleanup-recording',
        },
      });
    }
  };

  useEffect(() => {
    return () => {
      cleanupRecording();
    };
  }, []);

  const handleCancel = async () => {
    if (hasPermissions) {
      Alert.alert(t('cancel_recording'), t('cancel_recording_message'), [
        {
          text: t('no_continue'),
          style: 'cancel',
        },
        {
          text: t('yes_cancel'),
          style: 'destructive',
          onPress: async () => {
            try {
              await cleanupRecording();
              posthog.capture('recording_cancelled', {
                duration: recordingDuration,
              });
              AppEventsLogger.logEvent('recording_cancelled', {
                duration: recordingDuration,
              });
              navigation.goBack();
            } catch (error) {
              console.error('Error cancelling recording:', error);
            }
          },
        },
      ]);
    } else {
      navigation.goBack();
    }
  };

  // Update the handlePauseResume function
  const handlePauseResume = async () => {
    if (recording) {
      if (paused) {
        // Resume recording
        handlePauseStateChange(false);
        try {
          animationRef.current?.play();
          await audioRecorderPlayer.resumeRecorder();
          await startSpeechToText();

          posthog.capture('recording_resumed', {
            duration: recordingDuration,
          });
          AppEventsLogger.logEvent('recording_resumed', {
            duration: recordingDuration,
          });
        } catch (error) {
          console.error('Error resuming recording:', error);
          Sentry.captureException(error, {
            tags: {
              component: 'recording-screen',
              action: 'resume-recording',
            },
          });
        }
      } else {
        // Pause recording
        handlePauseStateChange(true);
        try {
          await audioRecorderPlayer.pauseRecorder();
          await Voice.stop();
          animationRef.current?.pause();
          // Save current transcript segment when pausing
          if (savedTranscript && savedTranscript.trim().length > 0) {
            dispatch(addTranscriptSegment(savedTranscript));
            console.log('Transcript segment saved:', savedTranscript);

            // Clear the current transcript text after saving it as a segment
            dispatch(updateTranscript(''));

            console.log('Cleared current transcript');
          }

          console.log('Recording paused');
          posthog.capture('recording_paused', {
            duration: recordingDuration,
          });
          AppEventsLogger.logEvent('recording_paused', {
            duration: recordingDuration,
          });
        } catch (error) {
          console.error('Error pausing recording:', error);
          Sentry.captureException(error, {
            tags: {
              component: 'recording-screen',
              action: 'pause-recording',
            },
          });
        }
      }
    }
  };

  const [appState, setAppState] = useState(AppState.currentState);

  useEffect(() => {
    const sub = AppState.addEventListener('change', setAppState);
    return () => sub.remove();
  }, []);

  const checkAndRequestPermissions = async () => {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'Microphone Permission',
            message:
              'Bold Notes needs access to your microphone to record audio.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );
        setHasPermissions(granted === PermissionsAndroid.RESULTS.GRANTED);
      } else {
        // iOS permissions check
        try {
          const microphonePermission = await check(PERMISSIONS.IOS.MICROPHONE);
          const speechPermission = await check(
            PERMISSIONS.IOS.SPEECH_RECOGNITION,
          );

          // If either permission is denied, request it
          if (microphonePermission === RESULTS.DENIED) {
            const micResult = await request(PERMISSIONS.IOS.MICROPHONE);
            if (micResult === RESULTS.GRANTED) {
              // If microphone was granted, check speech recognition
              const speechResult = await request(
                PERMISSIONS.IOS.SPEECH_RECOGNITION,
              );
              setHasPermissions(speechResult === RESULTS.GRANTED);
            } else {
              setHasPermissions(false);
            }
          } else if (speechPermission === RESULTS.DENIED) {
            const speechResult = await request(
              PERMISSIONS.IOS.SPEECH_RECOGNITION,
            );
            setHasPermissions(speechResult === RESULTS.GRANTED);
          } else {
            // Both permissions are either granted or blocked
            setHasPermissions(
              microphonePermission === RESULTS.GRANTED &&
                speechPermission === RESULTS.GRANTED,
            );
          }
        } catch (error) {
          console.error('Error checking iOS permissions:', error);
          setHasPermissions(false);
        }
      }
    } catch (err) {
      console.error('Error checking permissions:', err);
      setHasPermissions(false);
    }
  };

  useEffect(() => {
    checkAndRequestPermissions();
  }, []);

  const openSettings = () => {
    if (Platform.OS === 'ios') {
      Linking.openURL('app-settings://');
      navigation.goBack();
    } else {
      Linking.openSettings();
      navigation.goBack();
    }
  };

  return (
    <>
      {isProcessing ? (
        <ProcessingLoader
          progress={processingProgress}
          steps={processingSteps}
          // subMessage="You can leave the app open, we will notify you when the analysis is done"
        />
      ) : hasPermissions === null ? (
        <View style={styles.container}>
          <Header
            title="Bold Notes - AI"
            onBackPress={() => handleCancel()}
            disabled={isProcessing}
            showRightComponent={false}
            middleContent={<LogoHeader showLogo={showAppLogo} />}
          />
          <View style={styles.permissionsContainer}>
            <Text style={styles.permissionsMessage}>
              {t('checking_permissions')}
            </Text>
          </View>
        </View>
      ) : hasPermissions === false ? (
        <View style={styles.container}>
          <Header
            title="Bold Notes - AI"
            onBackPress={() => handleCancel()}
            disabled={isProcessing}
            showRightComponent={false}
            middleContent={<LogoHeader showLogo={showAppLogo} />}
          />
          <View style={styles.permissionsContainer}>
            <Text style={styles.permissionsTitle}>
              {t('permissions_required')}
            </Text>
            <Text style={styles.permissionsMessage}>
              {Platform.OS === 'ios'
                ? t('permissions_message_ios')
                : t('permissions_message_android')}
            </Text>
            <TouchableOpacity
              style={styles.settingsButton}
              onPress={openSettings}>
              <Text style={styles.settingsButtonText}>
                {t('open_settings')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View style={styles.container}>
          <Header
            title="Bold Notes - AI"
            onBackPress={() => handleCancel()}
            disabled={isProcessing}
            showRightComponent={false}
            middleContent={<LogoHeader showLogo={showAppLogo} />}
          />
          <View style={styles.timerContainer}>
            <Text style={styles.timerText}>
              {formatTime(recordingDuration)}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.startRecordingContainer}
            onPress={() => handlePauseResume()}
            activeOpacity={0.5}>
            <View style={styles.startRecordingContainerInner}>
              <Image
                source={paused ? StartRecording : PauseRecording}
                style={styles.startRecording}
              />
            </View>
          </TouchableOpacity>
          <Text style={styles.tapToPauseRecording}>
            {paused ? 'Tap to unpause recording' : 'Tap to pause recording'}
          </Text>
          <LottieView
            ref={animationRef}
            source={VoiceRecording}
            autoPlay={true}
            loop={true}
            style={styles.lottieAnimation}
          />
          {paused ? (
            <View style={styles.bottomContainer}>
              <TouchableOpacity
                style={styles.saveButton}
                onPress={handleRecord}
                disabled={isProcessing}>
                <Image source={DownloadIcon} style={styles.buttonIcon} />
                <Text style={styles.saveButtonText}>{t('save')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <RecordingSettingsBar />
          )}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  waveformContainer: {
    marginTop: 100,
  },
  startRecordingContainer: {
    marginTop: 50,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    padding: 10,
    borderRadius: 1000,
    width: 115,
    height: 115,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4.84,
  },
  tapToPauseRecording: {
    fontSize: 14,
    color: '#B7B7BA',
    fontFamily: FONTS.MANROPE.BOLD,
    textAlign: 'center',
    marginTop: 40,
  },
  startRecordingContainerInner: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#64CDFF',
    borderRadius: 1000,
    width: 92,
    height: 92,
    borderWidth: 3,
    borderColor: 'rgba(0, 17, 2, 0.16)',
  },
  startRecording: {
    width: 27,
    height: 42,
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
    marginTop: 50,
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    gap: 20,
  },
  timerText: {
    fontSize: 42,
    color: '#64CDFF',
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
    backgroundColor: theme.colors.primary,
    paddingVertical: 15,
    paddingHorizontal: 25,
    flex: 1,
    borderRadius: 2000,
    borderColor: 'rgba(0, 0, 0, 0.16)',
    borderWidth: 1,
  },
  buttonIcon: {
    width: 17,
    height: 17,
    marginRight: 10,
    tintColor: '#FFF',
  },
  cancelButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  saveButtonText: {
    color: '#FFF',
    fontSize: 16,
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
  testButton: {
    position: 'absolute',
    top: 100,
    right: 20,
    backgroundColor: '#FF5722',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    zIndex: 100,
  },
  testButtonText: {
    color: '#FFFFFF',
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontSize: 12,
  },
  pausePlayButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 30,
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF50',
  },
  pausePlayButtonInner: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  pausePlayIcon: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: 'bold',
  },
  titleButton: {
    fontSize: 20,
    paddingHorizontal: 12,
    paddingVertical: 15,
    marginBottom: 8,
  },
  titleButtonText: {
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontSize: 18,
    color: theme.colors.primary,
  },
  animationContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: -400,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 0,
  },
  lottieAnimation: {
    width: Dimensions.get('window').width,
    height: 250,
  },
  permissionsContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  permissionsTitle: {
    fontSize: 24,
    fontFamily: FONTS.MANROPE.BOLD,
    color: theme.colors.primary,
    marginBottom: 16,
    textAlign: 'center',
  },
  permissionsMessage: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#666',
    textAlign: 'center',
    marginBottom: 32,
  },
  settingsButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  settingsButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
});

// Helper function to format time (MM:SS.ms)
const formatTime = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes.toString().padStart(2, '0')}:${remainingSeconds
    .toString()
    .padStart(2, '0')}`;
};
