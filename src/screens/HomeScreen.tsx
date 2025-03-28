import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  PermissionsAndroid,
  Platform,
  Animated,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
} from 'react-native';
import Voice, {
  SpeechResultsEvent,
  SpeechErrorEvent,
} from '@react-native-voice/voice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {summarizeTextCohere} from '../utils/summariseText';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useDispatch, useSelector} from 'react-redux';
import {updateTranscript} from '../store/slices/transcriptSlice';
import {RootState} from '../store';
import {theme} from '../constants/THEME';
import {logout} from '../store/slices/authSlice';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import Slider from '@react-native-community/slider';
import RNFS from 'react-native-fs';

export default function App() {
  const dispatch = useDispatch();
  const savedTranscript = useSelector(
    (state: RootState) => state.transcript.text,
  );

  // Speech recognition states
  const [recording, setRecording] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [partialResults, setPartialResults] = useState<string[]>([]);
  const [animation] = useState(new Animated.Value(1));

  // Audio player states
  const [audioRecorderPlayer] = useState(new AudioRecorderPlayer());
  const [recordingPath, setRecordingPath] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentPosition, setCurrentPosition] = useState(0);
  const [duration, setDuration] = useState(0);

  const [summary, setSummary] = useState('');
  const [selectedText, setSelectedText] = useState('');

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

  const startSpeechToText = async () => {
    try {
      await Voice.start('en-US');
    } catch (e) {
      console.error('Error starting Voice:', e);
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
    await requestPermissions();
    if (!recording) {
      setRecording(true);
      const path = Platform.select({
        ios: 'recording.m4a',
        android: `${RNFS.CacheDirectoryPath}/recording.mp3`,
      });

      try {
        // Start audio recording
        const result = await audioRecorderPlayer.startRecorder(path);
        setRecordingPath(''); // Clear existing path while recording

        // Start speech recognition
        Voice.onSpeechResults = event => {
          const newText = event.value?.[0] || '';
          if (!savedTranscript?.includes(newText)) {
            const updatedTranscript = savedTranscript
              ? `${savedTranscript}\n${newText}`
              : newText;
            dispatch(updateTranscript(updatedTranscript));
          }
        };
        startSpeechToText();
      } catch (error) {
        console.error('Error starting recording:', error);
      }
    } else {
      setRecording(false);
      try {
        // Stop audio recording
        const result = await audioRecorderPlayer.stopRecorder();
        setRecordingPath(result);
        
        // Stop speech recognition
        stopSpeechToText();
      } catch (error) {
        console.error('Error stopping recording:', error);
      }
    }
  };

  const handleLogout = () => {
    dispatch(logout());
  };

  const handleSelectionChange = (event: any) => {
    const {selection} = event.nativeEvent;
    if (selection.start !== selection.end) {
      const selected = savedTranscript.slice(selection.start, selection.end);
      setSelectedText(selected);
    } else {
      setSelectedText('');
    }
  };

  const handleSummarize = async () => {
    const textToSummarize = selectedText || savedTranscript;
    if (!textToSummarize) {
      return;
    }

    if (textToSummarize.length < 250) {
      Alert.alert(
        'Not enough text',
        'Please select at least 250 characters to generate a summary.',
        [{text: 'OK'}],
      );
      return;
    }

    try {
      const result = await summarizeTextCohere(textToSummarize);
      setSummary(result);
      await AsyncStorage.setItem('last_summary', result);
    } catch (e) {
      console.error('Summarization failed:', e);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const handlePlayRecording = async () => {
    if (!recordingPath) return;

    try {
      if (isPlaying) {
        await audioRecorderPlayer.pausePlayer();
        setIsPlaying(false);
      } else {
        setIsPlaying(true);
        await audioRecorderPlayer.startPlayer(recordingPath);
        audioRecorderPlayer.addPlayBackListener(e => {
          setCurrentPosition(e.currentPosition / 1000);
          setDuration(e.duration / 1000);
          if (e.currentPosition === e.duration) {
            setIsPlaying(false);
            setCurrentPosition(0);
            audioRecorderPlayer.removePlayBackListener();
          }
        });
      }
    } catch (error) {
      console.error('Error playing recording:', error);
      setIsPlaying(false);
    }
  };

  const handleSkip = async (seconds: number) => {
    const newPosition = (currentPosition + seconds) * 1000;
    await audioRecorderPlayer.seekToPlayer(newPosition);
  };

  const handleSeek = async (value: number) => {
    await audioRecorderPlayer.seekToPlayer(value * 1000);
  };

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      await PermissionsAndroid.requestMultiple([
        PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
        PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
      ]);
    } else if (Platform.OS === 'ios') {
      try {
        await Voice.isAvailable();
      } catch (error) {
        console.error('Error checking voice availability:', error);
      }
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Bold Notes</Text>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
          <Icon name="logout" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.contentContainer}>
        <ScrollView
          style={styles.scrollContainer}
          contentContainerStyle={[
            styles.scrollContent,
            {paddingBottom: !recording && recordingPath ? 120 : 20},
          ]}>
          <TextInput
            style={styles.editor}
            multiline
            value={savedTranscript}
            onChangeText={text => dispatch(updateTranscript(text))}
            onSelectionChange={handleSelectionChange}
            scrollEnabled={true}
            textAlignVertical="top"
            placeholder="Start typing or talking..."
          />

          {partialResults.length > 0 && (
            <Text style={styles.partialResults}>{partialResults[0]}</Text>
          )}
        </ScrollView>

        {(recording || !recordingPath) && (
          <TouchableOpacity onPress={handleRecord} style={styles.recordButton}>
            <Animated.View
              style={[
                styles.recordButtonInner,
                {
                  transform: [{scale: animation}],
                  backgroundColor: recording ? '#ff4444' : theme.colors.primary,
                },
              ]}>
              <Icon
                name={recording ? 'microphone' : 'microphone-outline'}
                size={32}
                color="white"
              />
            </Animated.View>
          </TouchableOpacity>
        )}

        {!recording && recordingPath && (
          <View style={styles.audioPlayerWrapper}>
            <View style={styles.audioPlayerContainer}>
              <View style={styles.audioControls}>
                <TouchableOpacity
                  onPress={() => handleSkip(-5)}
                  style={styles.controlButton}>
                  <Icon
                    name="rewind-5"
                    size={28}
                    color={theme.colors.primary}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handlePlayRecording}
                  style={styles.playPauseButton}>
                  <Icon
                    name={isPlaying ? 'pause' : 'play'}
                    size={32}
                    color="white"
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleSkip(5)}
                  style={styles.controlButton}>
                  <Icon
                    name="fast-forward-5"
                    size={28}
                    color={theme.colors.primary}
                  />
                </TouchableOpacity>
              </View>

              <View style={styles.progressContainer}>
                <Text style={styles.timeText}>
                  {formatTime(currentPosition)}
                </Text>
                <Slider
                  style={styles.progressBar}
                  minimumValue={0}
                  maximumValue={duration}
                  value={currentPosition}
                  onSlidingComplete={handleSeek}
                  minimumTrackTintColor={theme.colors.primary}
                  maximumTrackTintColor="#ddd"
                  thumbTintColor={theme.colors.primary}
                />
                <Text style={styles.timeText}>{formatTime(duration)}</Text>
              </View>
            </View>
          </View>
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
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 10,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
  },
  logoutButton: {
    padding: 8,
  },
  contentContainer: {
    flex: 1,
    position: 'relative',
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  editor: {
    flex: 1,
    minHeight: 200,
    fontSize: 16,
    lineHeight: 24,
    padding: 15,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  recordButton: {
    position: 'absolute',
    bottom: 30,
    right: 30,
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
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  audioPlayerWrapper: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
    backgroundColor: 'transparent',
  },
  audioPlayerContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 15,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  audioControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    marginBottom: 15,
  },
  controlButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playPauseButton: {
    backgroundColor: theme.colors.primary,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
  },
  progressBar: {
    flex: 1,
    marginHorizontal: 10,
    height: 40,
  },
  timeText: {
    fontSize: 12,
    color: '#666',
    minWidth: 40,
  },
  partialResults: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
    fontStyle: 'italic',
  },
});
