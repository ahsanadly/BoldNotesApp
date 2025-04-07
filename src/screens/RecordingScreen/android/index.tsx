import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  PermissionsAndroid,
  Platform,
  Animated,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Voice, {SpeechResultsEvent} from '@react-native-voice/voice';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import {useDispatch, useSelector} from 'react-redux';
import {updateTranscript} from '../../../store/slices/transcriptSlice';
import {addNote} from '../../../store/slices/notesSlice';
import {summarizeTextCohere} from '../../../utils/summariseText';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {theme} from '../../../constants/THEME';
import RNFS from 'react-native-fs';
import {useNavigation} from '@react-navigation/native';
import type {RootState} from '../../../store';
import {generateUUID} from '../../../utils/idGenerator';
import {TabSelector} from '../../../components/TabSelector';
import {TextInputComponent} from '../../../components/TextInput';

export default function RecordingScreenAndroid() {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const savedTranscript = useSelector(
    (state: RootState) => state.transcript.text,
  );

  const [recording, setRecording] = useState(false);
  const [animation] = useState(new Animated.Value(1));
  const [audioRecorderPlayer] = useState(new AudioRecorderPlayer());
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState('voice');
  const [recordingPath, setRecordingPath] = useState<string | null>(null);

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

  useEffect(() => {
    let isMounted = true;

    const initializeVoice = async () => {
      if (!Voice) {
        console.error('Voice module is not loaded');
        return;
      }

      try {
        // Check if Google app is installed (required for speech recognition)
        const isGoogleVoiceAvailable = await new Promise(resolve => {
          Voice.isAvailable()
            .then(() => resolve(true))
            .catch(() => resolve(false));
        });

        if (!isGoogleVoiceAvailable) {
          Alert.alert(
            'Speech Recognition Unavailable',
            'Please make sure the Google app is installed and up to date.',
            [
              {
                text: 'OK',
                onPress: () => navigation.goBack(),
              },
            ],
          );
          return;
        }

        // First destroy any existing instance
        await Voice.destroy();
        await Voice.removeAllListeners();

        // Set up event handlers
        Voice.onSpeechStart = () => {
          if (isMounted) console.log('Speech started');
        };
        Voice.onSpeechEnd = () => {
          if (isMounted) console.log('Speech ended');
        };
        Voice.onSpeechError = error => {
          if (isMounted) {
            console.error('Speech error:', error);
            if (error.error?.message) {
              Alert.alert('Speech Error', error.error.message);
            }
          }
        };
        Voice.onSpeechResults = (event: SpeechResultsEvent) => {
          if (!isMounted) return;
          const newText = event.value?.[0] || '';
          if (!savedTranscript?.includes(newText)) {
            const updatedTranscript = savedTranscript
              ? `${savedTranscript}\n${newText}`
              : newText;
            dispatch(updateTranscript(updatedTranscript));
          }
        };
      } catch (e) {
        console.error('Error initializing Voice:', e);
        if (isMounted) {
          Alert.alert(
            'Voice Recognition Error',
            'Please make sure you have granted microphone permissions and the Google app is installed.',
            [
              {
                text: 'Open Settings',
                onPress: () => {
                  // Open app settings
                  if (Platform.OS === 'android') {
                    PermissionsAndroid.openSettings();
                  }
                },
              },
              {
                text: 'Cancel',
                style: 'cancel',
              },
            ],
          );
        }
      }
    };

    // Add a delay before initialization
    setTimeout(() => {
      if (isMounted) {
        initializeVoice();
      }
    }, 500);

    return () => {
      isMounted = false;
      if (Voice) {
        Voice.destroy().then(() => {
          Voice.removeAllListeners();
        });
      }
    };
  }, [dispatch, savedTranscript, navigation]);

  const requestPermissions = async () => {
    try {
      const granted = await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
        PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
      ]);

      const audioGranted =
        granted['android.permission.RECORD_AUDIO'] ===
        PermissionsAndroid.RESULTS.GRANTED;
      if (!audioGranted) {
        Alert.alert(
          'Permission Required',
          'Microphone permission is required to record audio.',
        );
        return false;
      }
      return true;
    } catch (err) {
      console.error('Permission request error:', err);
      return false;
    }
  };

  const startSpeechToText = async () => {
    try {
      const isAvailable = await Voice.isAvailable();
      if (!isAvailable) {
        Alert.alert(
          'Speech Recognition Unavailable',
          'Please make sure the Google app is installed and up to date.',
        );
        return;
      }
      await Voice.start('en-US');
    } catch (e) {
      console.error('Error starting Voice:', e);
      Alert.alert(
        'Error',
        'Failed to start speech recognition. Please make sure the Google app is installed and microphone permissions are granted.',
      );
    }
  };

  const stopSpeechToText = async () => {
    try {
      await Voice.stop();
      await Voice.destroy();
    } catch (e) {
      console.error('Error stopping Voice:', e);
    }
  };

  const handleRecord = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    if (!recording) {
      setRecording(true);
      setIsProcessing(false);
      const timestamp = new Date().getTime();
      const path = `${RNFS.CachesDirectoryPath}/recording_${timestamp}.mp3`;
      setRecordingPath(path);

      try {
        await audioRecorderPlayer.startRecorder(path);
        await startSpeechToText();
      } catch (error) {
        console.error('Error starting recording:', error);
        setRecording(false);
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

      try {
        await audioRecorderPlayer.stopRecorder();
        await stopSpeechToText();

        if (recordingPath) {
          const exists = await RNFS.exists(recordingPath);
          if (!exists) {
            throw new Error('Recording file not found');
          }

          const stats = await RNFS.stat(recordingPath);
          const duration = Math.floor(stats.size / (32 * 1024));

          const summary = await summarizeTextCohere(savedTranscript);
          const newNoteId = generateUUID();

          dispatch(
            addNote({
              id: newNoteId,
              title: savedTranscript.slice(0, 30) + '...',
              text: savedTranscript || '',
              audio_url: recordingPath,
              created_at: new Date().toISOString(),
              duration,
              summary: summary,
            }),
          );
          dispatch(updateTranscript(''));
          navigation.goBack();
        }
      } catch (error) {
        console.error('Error stopping recording:', error);
        setIsProcessing(false);
        Alert.alert('Error', 'Failed to save recording. Please try again.');
      }
    }
  };

  const handleTextSubmit = async (text: string) => {
    setIsProcessing(true);
    try {
      const summary = await summarizeTextCohere(text);
      const newNoteId = generateUUID();
      dispatch(
        addNote({
          id: newNoteId,
          title: text.slice(0, 30) + '...',
          text: text,
          created_at: new Date().toISOString(),
          duration: 0,
          audio_url: '',
          summary: summary,
        }),
      );
      navigation.goBack();
    } catch (error) {
      console.error('Error generating summary:', error);
      setIsProcessing(false);
      Alert.alert('Error', 'Failed to generate summary. Please try again.');
    }
  };

  const buttonBackgroundColor = recording ? '#ff4444' : theme.colors.primary;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          disabled={isProcessing}>
          <Icon name="arrow-left" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>New Recording</Text>
      </View>

      {/* <TabSelector
        tabs={[
          {id: 'voice', label: 'Voice'},
          // {id: 'text', label: 'Text'},
        ]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      /> */}

      <View style={styles.contentContainer}>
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
      </View>
    </View>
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
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 20,
    paddingBottom: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
    marginLeft: 16,
  },
  backButton: {
    padding: 8,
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
});
