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
import Voice from '@react-native-voice/voice';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {summarizeTextCohere} from '../utils/summariseText';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useDispatch, useSelector} from 'react-redux';
import {
  resetTranscript,
  updateTranscript,
} from '../store/slices/transcriptSlice';
import {RootState} from '../store';
import {theme} from '../constants/THEME';
import {logout} from '../store/slices/authSlice';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import Slider from '@react-native-community/slider';
import RNFS from 'react-native-fs';
import {useNavigation, RouteProp, useRoute} from '@react-navigation/native';
import {addNote, resetNotes} from '../store/slices/notesSlice';

type RootStackParamList = {
  Home: {noteId?: string};
  NotesList: undefined;
};

type HomeScreenRouteProp = RouteProp<RootStackParamList, 'Home'>;

export default function App() {
  const dispatch = useDispatch();
  const savedTranscript = useSelector(
    (state: RootState) => state.transcript.text,
  );
  const navigation = useNavigation();
  const route = useRoute<HomeScreenRouteProp>();
  const notes = useSelector((state: RootState) => state.notes.notes);

  // Speech recognition states
  const [recording, setRecording] = useState(false);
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

  useEffect(() => {
    if (route.params?.noteId) {
      const existingNote = notes.find(note => note.id === route.params.noteId);
      if (existingNote) {
        console.log('Loading note with audio path:', existingNote.audioPath);
        dispatch(updateTranscript(existingNote.text));
        setRecordingPath(existingNote.audioPath);
        setDuration(existingNote.duration);
        setCurrentPosition(0);
        if (isPlaying) {
          audioRecorderPlayer.stopPlayer();
          setIsPlaying(false);
        }
      }
    } else {
      dispatch(updateTranscript(''));
      setRecordingPath('');
      setDuration(0);
      setCurrentPosition(0);
    }
  }, [route.params?.noteId]);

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

  const generateUUID = () => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(
      /[xy]/g,
      function (c) {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      },
    );
  };

  const handleRecord = async () => {
    if (route.params?.noteId) {
      Alert.alert(
        'Cannot Record',
        'Recording is disabled while viewing an existing note.',
        [{text: 'OK'}],
      );
      return;
    }

    await requestPermissions();
    if (!recording) {
      setRecording(true);
      const timestamp = new Date().getTime();
      const path = Platform.select({
        ios: `recording_${timestamp}.m4a`,
        android: `${RNFS.CachesDirectoryPath}/recording_${timestamp}.mp3`,
      });

      try {
        const result = await audioRecorderPlayer.startRecorder(path);
        setRecordingPath('');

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
        const result = await audioRecorderPlayer.stopRecorder();
        setRecordingPath(result);

        // Get duration
        await audioRecorderPlayer.startPlayer(result);
        audioRecorderPlayer.addPlayBackListener(e => {
          const duration = Math.floor(e.duration / 1000);
          audioRecorderPlayer.stopPlayer();
          audioRecorderPlayer.removePlayBackListener();

          // Create new note
          const title = savedTranscript
            ? savedTranscript.slice(0, 30) + '...'
            : 'New Recording';

          const newNoteId = generateUUID();
          dispatch(
            addNote({
              id: newNoteId,
              title,
              text: savedTranscript || '',
              audioPath: result,
              date: new Date().toISOString(),
              duration,
            }),
          );

          // Navigate to the newly created note
          navigation.setParams({noteId: newNoteId});
        });

        stopSpeechToText();
      } catch (error) {
        console.error('Error stopping recording:', error);
      }
    }
  };

  const handleLogout = () => {
    dispatch(logout());
    dispatch(resetNotes());
    dispatch(resetTranscript());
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
    if (!recordingPath) {
      console.log('No recording path available');
      return;
    }

    try {
      if (isPlaying) {
        await audioRecorderPlayer.pausePlayer();
        setIsPlaying(false);
      } else {
        setIsPlaying(true);
        console.log('Playing audio from path:', recordingPath);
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

  useEffect(() => {
    return () => {
      if (isPlaying) {
        audioRecorderPlayer.stopPlayer();
        audioRecorderPlayer.removePlayBackListener();
      }
    };
  }, [isPlaying, audioRecorderPlayer]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}>
          <Icon name="arrow-left" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
        {route.params?.noteId ? (
          <Text style={styles.headerTitle}>View Note</Text>
        ) : (
          <Text style={styles.headerTitle}>New Recording</Text>
        )}
      </View>

      <View style={styles.contentContainer}>
        {savedTranscript && (
          <ScrollView
            style={styles.scrollContainer}
            contentContainerStyle={[
              styles.scrollContent,
              {paddingBottom: !recording && recordingPath ? 180 : 100},
            ]}>
            <TextInput
              style={styles.editor}
              multiline
              value={savedTranscript}
              onChangeText={text => dispatch(updateTranscript(text))}
              onSelectionChange={handleSelectionChange}
              scrollEnabled={true}
              textAlignVertical="top"
              editable={false}
            />
          </ScrollView>
        )}

        {!route.params?.noteId && (
          <View style={styles.emptyStateContainer}>
            <TouchableOpacity
              onPress={handleRecord}
              style={styles.recordButton}>
              <Animated.View
                style={[
                  styles.recordButtonInner,
                  {
                    transform: [{scale: animation}],
                    backgroundColor: recording
                      ? '#ff4444'
                      : theme.colors.primary,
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
                    size={22}
                    color={theme.colors.primary}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handlePlayRecording}
                  style={styles.playPauseButton}>
                  <Icon
                    name={isPlaying ? 'pause' : 'play'}
                    size={24}
                    color="white"
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleSkip(5)}
                  style={styles.controlButton}>
                  <Icon
                    name="fast-forward-5"
                    size={22}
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
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerButton: {
    padding: 8,
    marginRight: 8,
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
  micButtonContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 30,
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
  audioPlayerWrapper: {
    position: 'absolute',
    bottom: 20,
    left: 16,
    right: 16,
  },
  audioPlayerContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.15,
    shadowRadius: 3.84,
    elevation: 3,
  },
  audioControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    gap: 24,
  },
  controlButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playPauseButton: {
    backgroundColor: theme.colors.primary,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  progressBar: {
    flex: 1,
    marginHorizontal: 8,
    height: 32,
  },
  timeText: {
    fontSize: 11,
    color: '#666',
    minWidth: 35,
    textAlign: 'center',
  },
  sliderThumb: {
    width: 12,
    height: 12,
  },
  backButton: {
    padding: 8,
    flexDirection: 'row',
    gap: 10,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyStateText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
});
