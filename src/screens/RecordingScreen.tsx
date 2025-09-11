/* eslint-disable react-hooks/exhaustive-deps */
import {useNavigation} from '@react-navigation/native';
import * as Sentry from '@sentry/react-native';
import LottieView from 'lottie-react-native';
import {usePostHog} from 'posthog-react-native';
import React, {useEffect, useRef, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {
  Alert,
  AppState,
  Dimensions,
  Image,
  Keyboard,
  Linking,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AudioRecorderPlayer, {
  AudioSet,
  AVEncoderAudioQualityIOSType,
  AVEncodingOption,
} from 'react-native-audio-recorder-player';
import RNFS from 'react-native-fs';
import {check, PERMISSIONS, request, RESULTS} from 'react-native-permissions';
import {useDispatch, useSelector} from 'react-redux';
import {useStopwatch} from 'react-timer-hook';
import DownloadIcon from '../assets/Icons/Save.png';
import Header from '../components/Header';
import LogoHeader from '../components/Header/LogoHeader';
import PulseButtonSkia from '../components/PauseButton';
import ProcessingLoader from '../components/ProcessingLoader';
import RecordingSettingsBar from '../components/RecordingSettingsBar';
import {FONTS} from '../constants/fonts';
import {theme} from '../constants/THEME';
import liveActivityService from '../lib/liveActivityService';
import notificationService from '../lib/notificationService';
import NativeAudioSession from '../native/NativeAudioSession';
import type {RootState} from '../store';
import {addLocalNote} from '../store/slices/localNotesSlice';
import {
  addNote,
  addProcessingNote,
  removeProcessingNote,
  updateProcessingNote,
} from '../store/slices/notesSlice';
import {processRecording} from '../utils/recordingProcessor';

interface RecordingScreeniOSProps {
  hideHeader?: boolean;
}

export default function RecordingScreen(props: any) {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const animationRef = useRef<LottieView>(null);
  const hideHeader = false;
  const posthog = usePostHog();
  const {t} = useTranslation();
  const isLiveActivityEnabled = props.route.params.isLiveActivityEnabled;
  const meetingEvent = props.route.params.meetingEvent; // Google Calendar event data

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
  const [currentProcessingNoteId, setCurrentProcessingNoteId] = useState<
    string | null
  >(null);

  // Get the initial language from Redux but keep it local
  const initialNotesLanguage = useSelector(
    (state: RootState) => state.settings.notesLanguage,
  );
  const [recordingLanguage, setRecordingLanguage] =
    useState(initialNotesLanguage);

  // Add meeting description state
  const [meetingDescription, setMeetingDescription] = useState('');

  // Add recording type state
  const [recordingType, setRecordingType] = useState('general');

  // Get default meeting description from settings
  const defaultMeetingDescription = useSelector(
    (state: RootState) => state.settings.defaultMeetingDescription,
  );

  const {email, name} = useSelector((state: RootState) => state.auth.user);
  const [paused, setPaused] = useState(false);
  const [isAppInBackground, setIsAppInBackground] = useState(false);
  const showAppLogo = useSelector(
    (state: RootState) => state.settings.showAppLogo,
  );
  const generateShareUrls = useSelector(
    (state: RootState) => state.settings.generateShareUrls,
  );
  const customVocabulary = useSelector(
    (state: RootState) => state.settings.customVocabulary,
  );
  const [processingSteps, setProcessingSteps] = useState([
    {label: 'Processing Your Recording', completed: false, current: true},
    {label: 'Creating Transcript', completed: false, current: false},
    {label: 'Creating Summary', completed: false, current: false},
    {label: 'Saving Note', completed: false, current: false},
  ]);

  // Use the react-timer-hook for smooth timer display
  const {
    totalSeconds,
    milliseconds,
    seconds,
    minutes,
    start: startStopwatch,
    pause: pauseStopwatch,
    reset: resetStopwatch,
  } = useStopwatch({
    autoStart: false,
    interval: 50, // Update every 50ms for smooth milliseconds display
  });

  // Live Activity timer update effect - wrapped with feature flag
  useEffect(() => {
    if (recording && Platform.OS === 'ios' && isLiveActivityEnabled) {
      try {
        const formattedTime = formatLiveActivityTime();
        NativeAudioSession.updateLiveActivityTimer(formattedTime, !paused);
      } catch (error) {
        console.error('Error updating Live Activity timer:', error);
      }
    }
  }, [totalSeconds, recording, paused, isLiveActivityEnabled]);

  const updateProcessingStep = (stepIndex: number) => {
    setProcessingSteps(prevSteps => {
      const updatedSteps = prevSteps.map((step, index) => {
        if (index < stepIndex) {
          return {...step, completed: true, current: false};
        } else if (index === stepIndex) {
          return {...step, completed: false, current: true};
        } else {
          return {...step, completed: false, current: false};
        }
      });

      // If this is the final step (step 3), mark all steps as completed
      if (stepIndex === 3) {
        updatedSteps.forEach((step, index) => {
          step.completed = true;
          step.current = false;
        });
      }

      // Update processing note in Redux
      if (currentProcessingNoteId) {
        dispatch(
          updateProcessingNote({
            id: currentProcessingNoteId,
            updates: {
              currentStep: stepIndex,
              steps: updatedSteps,
            },
          }),
        );
      }

      // Update Live Activity with current processing step
      if (Platform.OS === 'ios' && isLiveActivityEnabled) {
        try {
          const currentStep = updatedSteps[stepIndex]?.label || 'Processing...';
          NativeAudioSession.updateLiveActivityProcessing(
            currentStep,
            stepIndex,
          );
        } catch (error) {
          console.error('Error updating Live Activity processing:', error);
        }
      }

      return updatedSteps;
    });
  };

  const handleCloseProcessing = () => {
    navigation.goBack();
  };

  const handlePauseStateChange = (newPausedState: boolean) => {
    setPaused(newPausedState);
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
        await audioRecorderPlayer.startRecorder(path, audioOptions);
        animationRef.current?.play();
        startStopwatch(); // Start the stopwatch when recording starts

        // Start Live Activity on iOS - wrapped with feature flag
        if (Platform.OS === 'ios' && isLiveActivityEnabled) {
          try {
            // First, ensure any previous live activities are cleared before starting new one
            console.log(
              '🧹 Clearing any previous live activities before starting new recording...',
            );
            liveActivityService.cleanupOnRecordingStop();

            // Small delay to ensure cleanup completes before starting new activity
            setTimeout(() => {
              NativeAudioSession.startLiveActivityTimer();
            }, 100);
          } catch (error) {
            console.error('Error starting Live Activity:', error);
          }
        }
      } catch (error) {
        console.error('Error starting recording:', error);
        Sentry.captureException(error, {
          tags: {
            component: 'recording-screen',
            action: 'start-recording',
          },
        });
        Alert.alert(
          'Unable to start recording!',
          'We are unable to start recording. The microphone is being used by another app.',
        );
      }
    } else {
      setRecording(false);
      animationRef.current?.pause();
      pauseStopwatch(); // Pause the stopwatch when recording stops

      // Update Live Activity to show processing status instead of ending it
      if (Platform.OS === 'ios' && isLiveActivityEnabled) {
        try {
          NativeAudioSession.updateLiveActivityProcessing(
            'Processing Your Recording',
            0,
          );
        } catch (error) {
          console.error('Error updating Live Activity for processing:', error);
        }
      }

      posthog.capture('recording_save_initiated', {
        duration: totalSeconds,
      });
      setProcessingSteps([
        {label: 'Processing Your Recording', completed: false, current: true},
        {label: 'Creating Transcript', completed: false, current: false},
        {label: 'Creating Summary', completed: false, current: false},
        {label: 'Saving Note', completed: false, current: false},
      ]);
      setIsProcessing(true);
      setProcessingProgress(10);

      // Generate processing note ID and add to Redux
      const processingNoteId = `processing_${Date.now()}`;
      setCurrentProcessingNoteId(processingNoteId);

      dispatch(
        addProcessingNote({
          id: processingNoteId,
          title: 'Processing...',
          audioPath: '',
          duration: totalSeconds,
          created_at: new Date().toISOString(),
          progress: 0,
          currentStep: 0,
          steps: [
            {
              label: 'Processing Your Recording',
              completed: false,
              current: true,
            },
            {label: 'Creating Transcript', completed: false, current: false},
            {label: 'Creating Summary', completed: false, current: false},
            {label: 'Saving Note', completed: false, current: false},
          ],
        }),
      );

      try {
        audioRecorderPlayer.removeRecordBackListener();
        const result = await audioRecorderPlayer.stopRecorder();
        setProcessingProgress(25);

        // Update processing note with actual audio path
        dispatch(
          updateProcessingNote({
            id: processingNoteId,
            updates: {
              audioPath: result,
            },
          }),
        );

        const processingResult = await processRecording({
          audioPath: result,
          user: user,
          duration: totalSeconds,
          notesLanguage: recordingLanguage, // Use local language state instead of Redux
          email: email ?? '',
          name: name ?? '',
          posthog,
          dispatch,
          addNote,
          addLocalNote,
          updateProcessingStep,
          setProcessingProgress: (progress: number) => {
            setProcessingProgress(progress);
          },
          NativeAudioSession: NativeAudioSession,
          isLiveActivityEnabled: isLiveActivityEnabled,
          processingNoteId: processingNoteId,
          generateShareUrls,
          customVocabulary,
          meetingDescription: meetingDescription || defaultMeetingDescription, // Use local description or fallback to global default
          recordingType: recordingType, // Pass the selected recording type
          meetingEvent: meetingEvent, // Pass Google Calendar event data
        });

        if (processingResult.success) {
          if (currentProcessingNoteId) {
            dispatch(removeProcessingNote(currentProcessingNoteId));
            setCurrentProcessingNoteId(null);
          }

          // Update Live Activity with final processing step
          if (Platform.OS === 'ios' && isLiveActivityEnabled) {
            try {
              NativeAudioSession.updateLiveActivityProcessing(
                'Note Saved!',
                100,
              );
            } catch (error) {
              console.error(
                'Error updating Live Activity with final status:',
                error,
              );
            }
          }

          setTimeout(() => {
            if (Platform.OS === 'ios' && isLiveActivityEnabled) {
              liveActivityService.cleanupOnProcessingComplete();
            }
          }, 1500); // Show final status for 1.5 seconds before ending
          setIsProcessing(false); // Set processing to false before navigation
          // Navigate to home screen and clear the stack (only if not opened from notification)
          if (!notificationService.wasAppOpenedFromNotification()) {
            console.log(
              '🧭 Navigating to NotesList from processing completion',
            );
            (navigation as any).reset({
              index: 0,
              routes: [{name: 'NotesList'}],
            });
          } else {
            console.log(
              '🚫 Skipping navigation - app was opened from notification',
            );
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

          // End Live Activity on local save
          if (Platform.OS === 'ios' && isLiveActivityEnabled) {
            liveActivityService.cleanupOnError();
          }

          Alert.alert(
            'Connection is Unstable',
            "Don't worry your recording is saved. We will try and sync it again later.",
            [
              {
                text: t('ok'),
                onPress: () => {
                  (navigation as any).reset({
                    index: 0,
                    routes: [{name: 'NotesList'}],
                  });
                },
              },
            ],
          );
        }
      } catch (error: any) {
        console.error('Recording processing error:', error);
        console.log('🔄 Setting isProcessing to false (error)');
        setIsProcessing(false);
        setProcessingProgress(0);

        // Remove processing note from Redux
        if (currentProcessingNoteId) {
          dispatch(removeProcessingNote(currentProcessingNoteId));
          setCurrentProcessingNoteId(null);
        }

        // End Live Activity on error
        if (Platform.OS === 'ios' && isLiveActivityEnabled) {
          liveActivityService.cleanupOnError();
        }

        Alert.alert('Error', 'Failed to save recording. Please try again.');
      }
    }
  };

  const cleanupRecording = async () => {
    try {
      if (recording) {
        setRecording(false);
        audioRecorderPlayer.removeRecordBackListener();
        // Only stop if we're actually recording
        try {
          await audioRecorderPlayer.stopRecorder();
        } catch (error) {
          console.log('Recorder already stopped during cleanup:', error);
        }
        resetStopwatch(); // Reset the stopwatch when cleaning up

        // End Live Activity on iOS - wrapped with feature flag
        if (Platform.OS === 'ios' && isLiveActivityEnabled) {
          liveActivityService.cleanupOnRecordingStop();
        }
      }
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
      // Ensure Live Activity is ended when component unmounts - wrapped with feature flag
      if (Platform.OS === 'ios' && isLiveActivityEnabled) {
        liveActivityService.cleanupOnUnmount();
      }
    };
  }, [isLiveActivityEnabled]);

  const handleCancel = async () => {
    // Dismiss keyboard if open
    Keyboard.dismiss();

    posthog.capture('recording_cancel_pressed', {
      duration: totalSeconds,
    });
    if (hasPermissions) {
      Alert.alert(t('cancel_recording'), t('cancel_recording_message'), [
        {
          text: t('no_continue'),
          style: 'cancel',
          onPress: () => {
            posthog.capture('recording_close_canceled', {
              duration: totalSeconds,
            });
          },
        },
        {
          text: t('yes_cancel'),
          style: 'destructive',
          onPress: async () => {
            try {
              await cleanupRecording();
              posthog.capture('recording_close_confirmed', {
                duration: totalSeconds,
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

  // Add a ref to track if we just manually resumed
  // const justResumedRef = useRef(false);

  // Separate pause and resume functions for better control
  const handlePause = async () => {
    if (recording && !paused) {
      console.log('🔄 Pausing recording...');
      handlePauseStateChange(true);
      try {
        posthog.capture('recording_paused', {
          duration: totalSeconds,
        });
        await audioRecorderPlayer.pauseRecorder();
        animationRef.current?.pause();
        pauseStopwatch(); // Pause the stopwatch

        // Update Live Activity to show paused state - wrapped with feature flag
        if (Platform.OS === 'ios' && isLiveActivityEnabled) {
          try {
            const formattedTime = formatLiveActivityTime();
            NativeAudioSession.updateLiveActivityTimer(formattedTime, false);
          } catch (error) {
            console.error('Error updating Live Activity on pause:', error);
          }
        }

        console.log('✅ Recording paused successfully');
      } catch (error) {
        console.error('❌ Error pausing recording:', error);
        Sentry.captureException(error, {
          tags: {
            component: 'recording-screen',
            action: 'pause-recording',
          },
        });
        // Revert the pause state if there was an error
        handlePauseStateChange(false);
      }
    } else {
      console.log('⚠️ Cannot pause: recording=', recording, 'paused=', paused);
    }
  };

  const handleResume = async () => {
    if (recording && paused) {
      console.log(' Resuming recording...');
      handlePauseStateChange(false);
      // Set flag to prevent LiveActivity from re-pausing
      // justResumedRef.current = true;

      try {
        animationRef.current?.play();
        posthog.capture('recording_resumed', {
          duration: totalSeconds,
        });
        await audioRecorderPlayer.resumeRecorder();
        startStopwatch(); // Resume the stopwatch

        // Update Live Activity to show recording state - wrapped with feature flag
        if (Platform.OS === 'ios' && isLiveActivityEnabled) {
          try {
            const formattedTime = formatLiveActivityTime();
            NativeAudioSession.updateLiveActivityTimer(formattedTime, true);
          } catch (error) {
            console.error('Error updating Live Activity on resume:', error);
          }
        }

        console.log('✅ Recording resumed successfully');

        // Clear the flag after a short delay to allow normal LiveActivity interactions
        // setTimeout(() => {
        //   justResumedRef.current = false;
        // }, 1000);
      } catch (error) {
        console.error('❌ Error resuming recording:', error);
        Sentry.captureException(error, {
          tags: {
            component: 'recording-screen',
            action: 'resume-recording',
          },
        });
        // Revert the resume state if there was an error
        handlePauseStateChange(true);
        // justResumedRef.current = false;
      }
    } else {
      console.log('⚠️ Cannot resume: recording=', recording, 'paused=', paused);
    }
  };

  const handlePauseResume = async () => {
    if (recording) {
      if (paused) {
        await handleResume();
      } else {
        await handlePause();
      }
    }
  };

  // Separate function to handle ending the recording (for the dedicated end button)
  // This function is part of the separate end meeting button feature
  const handleEndRecording = async () => {
    if (recording) {
      posthog.capture('end_meeting_button_pressed', {
        duration: totalSeconds,
        was_paused: paused,
      });
      await handleRecord(); // This will end the recording and start processing
    }
  };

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
        try {
          const microphonePermission = await check(PERMISSIONS.IOS.MICROPHONE);
          if (microphonePermission === RESULTS.DENIED) {
            const micResult = await request(PERMISSIONS.IOS.MICROPHONE);
            setHasPermissions(micResult === RESULTS.GRANTED);
          } else {
            setHasPermissions(microphonePermission === RESULTS.GRANTED);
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

  // Format time with milliseconds using the stopwatch values
  const formatTime = () => {
    return `${minutes.toString().padStart(2, '0')}:${seconds
      .toString()
      .padStart(2, '0')}.${Math.floor(milliseconds / 10)
      .toString()
      .padStart(2, '0')}`;
  };

  // Format time for Live Activity (minutes and seconds only)
  const formatLiveActivityTime = () => {
    return `${minutes.toString().padStart(2, '0')}:${seconds
      .toString()
      .padStart(2, '0')}`;
  };

  // Handle pause from Live Activity - wrapped with feature flag
  // useEffect(() => {
  //   console.log('🔍 RecordingScreen: Checking route params:', route?.params);
  //   if (
  //     route?.params?.pauseFromLiveActivity &&
  //     recording &&
  //     !paused &&
  //     isLiveActivityEnabled &&
  //     !justResumedRef.current // Don't pause if we just resumed
  //   ) {
  //     console.log('🔄 Pausing recording from Live Activity deep link');
  //     handlePause(); // Use the dedicated pause function instead of toggle

  //     // Update Live Activity to show paused state
  //     if (Platform.OS === 'ios' && isLiveActivityEnabled) {
  //       const formattedTime = formatLiveActivityTime();
  //       NativeAudioSession.updateLiveActivityTimer(formattedTime, false);
  //     }
  //   }
  // }, [
  //   route?.params?.pauseFromLiveActivity,
  //   recording,
  //   paused,
  //   isLiveActivityEnabled,
  // ]);

  // App state tracking for background/foreground
  useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === 'active') {
        // App came back to foreground
        setIsAppInBackground(false);
      } else if (nextAppState.match(/inactive|background/)) {
        // App went to background
        setIsAppInBackground(true);
      }
    };

    const subscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );

    return () => {
      subscription?.remove();
    };
  }, []);

  // Handle local language change
  const handleRecordingLanguageChange = (newLanguage: string) => {
    setRecordingLanguage(newLanguage);
  };

  // Handle meeting description change
  const handleMeetingDescriptionChange = (description: string) => {
    setMeetingDescription(description);
  };

  // Handle recording type change
  const handleRecordingTypeChange = (typeId: string) => {
    setRecordingType(typeId);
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
      ) : hasPermissions === null ? (
        <View style={styles.container}>
          <Header
            title="Bold Notes - AI"
            showCross={true}
            onBackPress={() => handleCancel()}
            backIconStyle={styles.headerBackIcon}
            backButtonStyle={styles.headerBackButton}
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
            showCross={true}
            disabled={isProcessing}
            backIconStyle={styles.headerBackIcon}
            backButtonStyle={styles.headerBackButton}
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
            showCross={true}
            backIconStyle={styles.headerBackIcon}
            backButtonStyle={styles.headerBackButton}
            middleContent={<LogoHeader showLogo={showAppLogo} />}
          />
          <TouchableOpacity
            style={styles.keyboardDismissArea}
            activeOpacity={1}
            onPress={() => Keyboard.dismiss()}
          />
          <View style={styles.timerContainer}>
            <Text style={styles.timerText} numberOfLines={1}>
              {formatTime()}
            </Text>
          </View>
          {/* <TouchableOpacity
            style={styles.startRecordingContainer}
            onPress={() => handlePauseResume()}
            activeOpacity={0.5}>
            <Image
              source={paused ? StartRecording : PauseRecording}
              style={paused ? styles.pauseRecording : styles.startRecording}
            />
          </TouchableOpacity> */}
          {!isAppInBackground && (
            <>
              <PulseButtonSkia
                paused={paused}
                onPress={() => handlePauseResume()}
              />
              {/* <Waveform isPaused={paused} /> */}
            </>
          )}
          {/* <LottieView
            ref={animationRef}
            source={VoiceRecording}
            autoPlay={true}
            loop={true}
            style={styles.lottieAnimation}
          /> */}
          <Text style={styles.tapToPauseRecording}>
            {paused ? 'Tap to unpause recording' : 'Tap to pause recording'}
          </Text>

          {paused ? (
            <View style={styles.bottomContainer}>
              <TouchableOpacity
                style={styles.newRecordingButtonContainer}
                onPress={handleRecord}>
                <TouchableOpacity
                  style={styles.newRecordingButton}
                  onPress={handleRecord}>
                  <View style={styles.newRecordingButtonContent}>
                    <Image source={DownloadIcon} style={styles.buttonIcon} />
                    <Text style={styles.saveButtonText}>
                      {t('summarize_meeting')}
                    </Text>
                  </View>
                </TouchableOpacity>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <RecordingSettingsBar
                currentLanguage={recordingLanguage}
                onLanguageChange={handleRecordingLanguageChange}
                meetingDescription={
                  meetingDescription || defaultMeetingDescription
                }
                onMeetingDescriptionChange={handleMeetingDescriptionChange}
                recordingType={recordingType}
                onRecordingTypeChange={handleRecordingTypeChange}
              />
              {/* Dedicated End Meeting Button - Only visible when recording and not paused */}
              {recording && (
                <View style={styles.endMeetingContainer}>
                  <TouchableOpacity
                    style={styles.endMeetingButton}
                    onPress={() => {
                      handleEndRecording();
                    }}>
                    <View style={styles.endMeetingButtonContent}>
                      <Image source={DownloadIcon} style={styles.buttonIcon} />
                      <Text style={styles.endMeetingButtonText}>
                        {t('summarize_meeting')}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>
              )}
            </>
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
  headerBackIcon: {
    tintColor: theme.icon.dark,
  },
  headerBackButton: {
    backgroundColor: theme.button.text,
    borderWidth: 1,
    borderColor: '#EAECF0',
  },
  newRecordingButtonContainer: {
    alignSelf: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(29, 211, 68, 0.3)',
    borderRadius: 100,
    padding: 5,
    borderColor: 'rgba(24, 177, 57, 0.14)',
    borderWidth: 1,
    width: '93%',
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
  startRecordingContainer: {
    marginTop: 50,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    padding: 10,
    borderRadius: 1000,
    width: 105,
    height: 105,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4.84,
    zIndex: 1000,
  },
  tapToPauseRecording: {
    fontSize: 14,
    color: '#7E8180',
    fontFamily: FONTS.MANROPE.BOLD,
    textAlign: 'center',
    fontWeight: '700',
    marginTop: 50,
  },
  startRecording: {
    width: 80,
    height: 80,
  },
  pauseRecording: {
    width: 60,
    height: 60,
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
    marginTop: 100,
    marginBottom: 50,
    flexDirection: 'row',
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  timerText: {
    fontSize: 42,
    color: theme.colors.primary,
    fontWeight: '500',
    position: 'absolute',
    textAlign: 'center',
    fontFamily: FONTS.AZERET_MONO.EXTRA_BOLD, // Azeret Mono Bold
  },
  bottomContainer: {
    position: 'absolute',
    bottom: 100,
    width: '100%',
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
    marginTop: -60,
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
  keyboardDismissArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: -1,
  },
  endMeetingContainer: {
    position: 'absolute',
    bottom: 180, // Position above the settings bar when not paused
    width: '100%',
    alignItems: 'center',
    backgroundColor: '#F9F9F920',
    borderRadius: 16,
    overflow: 'hidden',
    padding: 10,
    borderWidth: 2.22,
    borderColor: '#FFFFFF10',
  },
  endMeetingButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 15,
    paddingHorizontal: 25,
    borderRadius: 2000,
    borderColor: 'rgba(0, 0, 0, 0.16)',
    borderWidth: 1,
    width: '93%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  endMeetingButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  endMeetingButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
});
