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
  ActivityIndicator,
} from 'react-native';
import Voice from '@react-native-voice/voice';
import {summarizeTextCohere} from '../utils/summariseText';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useDispatch, useSelector} from 'react-redux';
import {updateTranscript} from '../store/slices/transcriptSlice';
import {RootState} from '../store';
import {theme} from '../constants/THEME';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import Slider from '@react-native-community/slider';
import RNFS from 'react-native-fs';
import {useNavigation, RouteProp, useRoute} from '@react-navigation/native';
import {addNote, updateNote} from '../store/slices/notesSlice';
import Markdown from 'react-native-markdown-display';

type RootStackParamList = {
  Home: {noteId?: string};
  NotesList: undefined;
};

type HomeScreenRouteProp = RouteProp<RootStackParamList, 'Home'>;

type SummarySection = {
  title: string;
  points: string[];
  subSections?: SummarySection[];
};

type Summary = {
  title: string;
  date: string;
  sections: SummarySection[];
};

export type Note = {
  id: string;
  title: string;
  text: string;
  audioPath: string;
  date: string;
  duration: number;
  summary?: Summary;
};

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
  const [selectedText, setSelectedText] = useState('');
  const [structuredSummary, setStructuredSummary] = useState<Summary | null>(
    null,
  );

  // Add loading state
  const [isSummarizing, setIsSummarizing] = useState(false);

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
        await audioRecorderPlayer.startPlayer(result);
        audioRecorderPlayer.addPlayBackListener(e => {
          const duration = Math.floor(e.duration / 1000);
          audioRecorderPlayer.stopPlayer();
          audioRecorderPlayer.removePlayBackListener();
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
          navigation.setParams({noteId: newNoteId});
        });

        stopSpeechToText();
      } catch (error) {
        console.error('Error stopping recording:', error);
      }
    }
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

    setIsSummarizing(true); // Start loading
    try {
      const result = await summarizeTextCohere(textToSummarize);
      console.log('🚀 ~ handleSummarize ~ result:', result);

      // If we're viewing a note, update it with the summary
      if (route.params?.noteId) {
        const noteId = route.params.noteId;
        const existingNote = notes.find(note => note.id === noteId);
        if (existingNote) {
          dispatch(
            updateNote({
              ...existingNote,
              summary: result, // Now storing the markdown string directly
            }),
          );
        }
      }
    } catch (e) {
      console.error('Summarization failed:', e);
      Alert.alert('Error', 'Failed to generate summary. Please try again.');
    } finally {
      setIsSummarizing(false); // Stop loading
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

  const handleTranscriptChange = (text: string) => {
    dispatch(updateTranscript(text));

    // If we're viewing an existing note, update it
    if (route.params?.noteId) {
      const noteId = route.params.noteId;
      const existingNote = notes.find(note => note.id === noteId);
      if (existingNote) {
        dispatch(
          updateNote({
            ...existingNote,
            text: text,
            // Update the title if it's based on the transcript
            title: text ? text.slice(0, 30) + '...' : 'New Recording',
          }),
        );
      }
    }
  };

  // Add this helper function to determine what to display
  const renderContent = () => {
    const currentNote = route.params?.noteId
      ? notes.find(note => note.id === route.params.noteId)
      : null;

    if (currentNote?.summary) {
      return (
        <Markdown
          style={{
            heading1: {
              fontSize: 24,
              fontWeight: 'bold',
              color: '#000',
              marginBottom: 10,
              marginTop: 20,
            },
            heading2: {
              fontSize: 20,
              fontWeight: 'bold',
              color: '#222',
              marginBottom: 8,
              marginTop: 16,
            },
            paragraph: {
              fontSize: 16,
              lineHeight: 24,
              color: '#333',
              marginBottom: 8,
            },
            list_item: {
              fontSize: 16,
              lineHeight: 24,
              color: '#333',
              marginBottom: 4,
            },
            strong: {
              fontWeight: 'bold',
              color: '#000',
            },
            bullet_list: {
              marginLeft: 20,
            },
          }}>
          {currentNote.summary}
        </Markdown>
      );
    }

    return (
      <TextInput
        style={styles.editor}
        multiline
        value={savedTranscript}
        onChangeText={handleTranscriptChange}
        onSelectionChange={handleSelectionChange}
        scrollEnabled={true}
        textAlignVertical="top"
        editable={true}
      />
    );
  };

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
        {route.params?.noteId && (
          <TouchableOpacity
            style={styles.summarizeButton}
            onPress={handleSummarize}
            disabled={isSummarizing}>
            {isSummarizing ? (
              <ActivityIndicator color={theme.colors.primary} />
            ) : (
              <>
                <Icon
                  name="text-box-check"
                  size={24}
                  color={theme.colors.primary}
                />
                <Text style={styles.summarizeButtonText}>Summarize</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Add a full-screen loader */}
      {isSummarizing && (
        <View style={styles.loaderOverlay}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={styles.loaderText}>Generating summary...</Text>
        </View>
      )}

      <View style={styles.contentContainer}>
        <ScrollView
          style={styles.scrollContainer}
          contentContainerStyle={[
            styles.scrollContent,
            {paddingBottom: !recording && recordingPath ? 180 : 100},
          ]}>
          {renderContent()}
        </ScrollView>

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
    bottom: 40,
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
  summaryContainer: {
    flex: 1,
    padding: 20,
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 10,
  },
  summaryDate: {
    fontSize: 12,
    color: '#666',
    marginBottom: 20,
  },
  section: {
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 5,
  },
  bullet: {
    fontSize: 14,
    color: '#666',
  },
  subSection: {
    marginLeft: 20,
  },
  subSectionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 5,
  },
  subBullet: {
    fontSize: 12,
    color: '#666',
  },
  summarizeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    marginLeft: 'auto',
    gap: 8,
  },
  summarizeButtonText: {
    color: theme.colors.primary,
    fontSize: 16,
  },
  loaderOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  loaderText: {
    marginTop: 12,
    fontSize: 16,
    color: theme.colors.primary,
  },
});
