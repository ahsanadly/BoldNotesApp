import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import {useSelector} from 'react-redux';
import {useRoute, useNavigation} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import Slider from '@react-native-community/slider';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Markdown from 'react-native-markdown-display';
import {theme} from '../constants/THEME';
import type {RootState} from '../store';

type RootStackParamList = {
  NoteView: {noteId: string};
};

type NoteViewScreenRouteProp = RouteProp<RootStackParamList, 'NoteView'>;

export default function NoteViewScreen() {
  const route = useRoute<NoteViewScreenRouteProp>();
  const navigation = useNavigation();
  const notes = useSelector((state: RootState) => state.notes.notes);
  const currentNote = notes.find(note => note.id === route.params.noteId);

  const [audioRecorderPlayer] = useState(new AudioRecorderPlayer());
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentPosition, setCurrentPosition] = useState(0);
  const [duration, setDuration] = useState(currentNote?.duration || 0);

  useEffect(() => {
    return () => {
      if (isPlaying) {
        audioRecorderPlayer.stopPlayer();
        audioRecorderPlayer.removePlayBackListener();
      }
    };
  }, [isPlaying, audioRecorderPlayer]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };
  console.log('🚀 ~ handlePlayRecording ~ currentNote:', currentNote);

  const handlePlayRecording = async () => {
    if (!currentNote?.audio_url) {
      console.log('No audio path available');
      return;
    }

    try {
      if (isPlaying) {
        await audioRecorderPlayer.pausePlayer();
        setIsPlaying(false);
      } else {
        setIsPlaying(true);
        await audioRecorderPlayer.startPlayer(currentNote.audio_url);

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

  if (!currentNote) {
    return (
      <View style={styles.container}>
        <Text>Note not found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}>
          <Icon name="arrow-left" size={24} color={theme.colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{currentNote.title}</Text>
      </View>

      <ScrollView
        style={styles.contentContainer}
        contentContainerStyle={styles.scrollContent}>
        {currentNote.summary && (
          <Markdown style={markdownStyles}>{currentNote.summary}</Markdown>
        )}
      </ScrollView>

      {duration > 0 && (
        <View style={styles.audioPlayerWrapper}>
          <View style={styles.audioPlayerContainer}>
            <View style={styles.audioControls}>
              <TouchableOpacity
                onPress={() => handleSkip(-5)}
                style={styles.controlButton}>
                <Icon name="rewind-5" size={22} color={theme.colors.primary} />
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
              <Text style={styles.timeText}>{formatTime(currentPosition)}</Text>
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
    paddingHorizontal: 10,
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
    marginLeft: 8,
  },
  backButton: {
    padding: 8,
  },
  contentContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  audioPlayerWrapper: {
    paddingHorizontal: 16,
    paddingBottom: 40,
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
});

const markdownStyles = {
  heading1: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginBottom: 10,
    marginTop: 20,
  },
  heading2: {
    fontSize: 20,
    fontWeight: '700',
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
    fontWeight: '700',
    color: '#000',
  },
  bullet_list: {
    marginLeft: 20,
  },
};
