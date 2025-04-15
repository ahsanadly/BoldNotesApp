import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Platform,
  Share,
  Alert,
  Image,
  Modal,
} from 'react-native';
import {useSelector} from 'react-redux';
import {useRoute, useNavigation} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Markdown from 'react-native-markdown-display';
import {theme} from '../constants/THEME';
import type {RootState} from '../store';
import RNHTMLtoPDF from 'react-native-html-to-pdf'; // 👈 add at the top
import Header from '../components/Header';
import {FONTS} from '../constants/fonts';
import Screen from '../components/Screen';
import {supabase} from '../lib/supabase';
import AudioPlayer from '../components/AudioPlayer';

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
  const [activeTab, setActiveTab] = useState('Summary');
  const [menuVisible, setMenuVisible] = useState(false);
  const [shareModalVisible, setShareModalVisible] = useState(false);

  useEffect(() => {
    return () => {
      if (isPlaying) {
        audioRecorderPlayer.stopPlayer();
        audioRecorderPlayer.removePlayBackListener();
      }
    };
  }, [isPlaying, audioRecorderPlayer]);

  const formatDuration = (seconds: number) => {
    if (seconds < 60) {
      return `${Math.floor(seconds)}s`;
    } else if (seconds < 3600) {
      return `${Math.floor(seconds / 60)}m`;
    } else {
      const hours = Math.floor(seconds / 3600);
      return `${hours}hr${hours > 1 ? 's' : ''}`;
    }
  };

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

  const handleSeek = async (value: number) => {
    await audioRecorderPlayer.seekToPlayer(value * 1000);
  };

  const generatePDF = async () => {
    try {
      if (!currentNote?.summary) {
        Alert.alert('No content', 'This note has no summary to export.');
        return;
      }

      // Convert markdown to HTML (basic)
      const markdownToHTML = (md: string) => {
        return md
          .replace(/^### (.*$)/gim, '<h3>$1</h3>')
          .replace(/^## (.*$)/gim, '<h2>$1</h2>')
          .replace(/^# (.*$)/gim, '<h1>$1</h1>')
          .replace(/\*\*(.*?)\*\*/gim, '<strong>$1</strong>')
          .replace(/\*(.*?)\*/gim, '<em>$1</em>')
          .replace(/\n/gim, '<br />');
      };

      const htmlContent = `
      <html>
        <head>
          <style>
            body { font-family: Arial; padding: 20px; font-size: 14px; color: #333; }
            h1, h2, h3 { color: #111; }
            strong { font-weight: bold; }
          </style>
        </head>
        <body>
          ${markdownToHTML(currentNote.summary)}
        </body>
      </html>
    `;

      const options = {
        html: htmlContent,
        fileName: 'note_summary',
        directory: 'Documents',
      };

      const file = await RNHTMLtoPDF.convert(options);

      if (file.filePath) {
        await Share.share({
          url:
            Platform.OS === 'ios' ? file.filePath : `file://${file.filePath}`,
          title: 'Share Note as PDF',
        });
      } else {
        throw new Error('PDF file path not found');
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      Alert.alert('Error', 'Failed to generate PDF');
    }
  };

  const shareAsText = async () => {
    if (!currentNote?.summary) {
      return;
    }

    try {
      await Share.share({
        message: currentNote.summary,
        title: 'Share Note Summary',
      });
    } catch (error) {
      console.error('Error sharing text:', error);
      Alert.alert('Error', 'Failed to share text');
    }
  };

  if (!currentNote) {
    return (
      <View style={styles.container}>
        <Text>Note not found</Text>
      </View>
    );
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'Summary':
        return currentNote.summary ? (
          <Markdown style={markdownStyles}>{currentNote.summary}</Markdown>
        ) : (
          <Text style={styles.emptyMessage}>No summary available</Text>
        );
      case 'Transcript':
        return currentNote.text ? (
          <View style={styles.transcriptContainer}>
            {formatTranscript(currentNote.text)}
          </View>
        ) : (
          <Text style={styles.emptyMessage}>No transcript available</Text>
        );
      case 'Chat':
        return (
          <View style={styles.comingSoonContainer}>
            <Text style={styles.comingSoonText}>Coming Soon!</Text>
          </View>
        );
      default:
        return null;
    }
  };

  // Helper function to format transcript text
  const formatTranscript = text => {
    if (!text) return null;

    // First, try to detect if this is a structured transcript with speakers
    const hasStructuredSpeakers = /^([A-Za-z0-9\s]+):\s/m.test(text);

    if (hasStructuredSpeakers) {
      // Process as a multi-speaker transcript
      const lines = text.split('\n');
      let currentSpeaker = '';
      let segments = [];
      let currentSegment = null;

      lines.forEach(line => {
        const speakerMatch = line.match(/^([A-Za-z0-9\s]+):\s*(.*)/);

        if (speakerMatch) {
          // New speaker detected
          const speaker = speakerMatch[1].trim();
          const content = speakerMatch[2].trim();

          if (speaker !== currentSpeaker) {
            // Create a new segment for the new speaker
            currentSpeaker = speaker;
            currentSegment = {
              speaker: currentSpeaker,
              content: [content],
            };
            segments.push(currentSegment);
          } else if (currentSegment) {
            // Same speaker continues
            currentSegment.content.push(content);
          }
        } else if (line.trim() && currentSegment) {
          // Continuation of previous speaker's text
          currentSegment.content.push(line.trim());
        }
      });

      // Render the structured transcript
      return (
        <>
          {segments.map((segment, index) => (
            <View key={index} style={styles.transcriptSegment}>
              <Text style={styles.speakerName}>{segment.speaker}</Text>
              <View style={styles.speechBubble}>
                {segment.content.map((line, lineIndex) => (
                  <Text key={lineIndex} style={styles.transcriptText}>
                    {line}
                  </Text>
                ))}
              </View>
            </View>
          ))}
        </>
      );
    } else {
      // Process as a single-speaker or unstructured transcript
      // Split by paragraphs for better readability
      const paragraphs = text.split(/\n\s*\n/);

      return (
        <>
          {paragraphs.map((paragraph, index) => (
            <View key={index} style={styles.paragraphBubble}>
              <Text style={styles.transcriptText}>{paragraph.trim()}</Text>
            </View>
          ))}
        </>
      );
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Note',
      'Are you sure you want to delete this note? This action cannot be undone.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const {error: noteError} = await supabase
                .from('notes')
                .delete()
                .eq('id', currentNote.id);

              if (noteError) throw noteError;

              const {error: storageError} = await supabase.storage
                .from('recordings')
                .remove([`${currentNote.id}.m4a`]);

              if (storageError) throw storageError;

              navigation.goBack();
            } catch (error) {
              console.error('Error deleting note:', error);
              Alert.alert('Error', 'Failed to delete note');
            }
          },
        },
      ],
    );
  };

  return (
    <Screen style={styles.container}>
      <Header
        title="Insights"
        onBackPress={() => navigation.goBack()}
        titleStyle={styles.headerTitle}
        backIconStyle={styles.headerBackIcon}
        backButtonStyle={styles.headerBackButton}
        showBackButton
        showRightComponent
        onRightButtonPress={() => setShareModalVisible(true)}
      />

      <View style={styles.noteHeader}>
        <View style={styles.noteHeaderContainer}>
          <View style={styles.noteTitleContainer}>
            <Text
              style={styles.noteTitle}
              numberOfLines={1}
              ellipsizeMode="tail">
              {currentNote.title}
            </Text>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => handleDelete()}>
              <Image
                source={require('../assets/Icons/Bin.png')}
                style={styles.deleteIcon}
              />
            </TouchableOpacity>
          </View>
          <Text style={styles.noteDate}>
            {new Date(currentNote.created_at).toLocaleDateString('en-US', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </Text>
        </View>
        <View style={styles.durationContainer}>
          <Image
            source={require('../assets/Icons/Clock.png')}
            style={styles.clockIcon}
          />
          <Text style={styles.durationText}>{formatDuration(duration)}</Text>
        </View>
      </View>

      <View style={styles.tabContainer}>
        {['Summary', 'Transcript'].map(tab => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.tabButton,
              activeTab === tab && styles.activeTabButton,
            ]}
            onPress={() => setActiveTab(tab)}>
            <Text
              style={[
                styles.tabButtonText,
                activeTab === tab && styles.activeTabButtonText,
              ]}>
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.contentContainerFixed}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          nestedScrollEnabled={true}
          scrollEnabled={true}
          bounces={true}>
          {renderContent()}
        </ScrollView>
      </View>

      {duration > 0 && currentNote.audio_url && (
        <AudioPlayer
          audioUrl={currentNote?.audio_url}
          duration={duration}
          currentPosition={currentPosition}
          isPlaying={isPlaying}
          audioRecorderPlayer={audioRecorderPlayer}
          onPlayPause={handlePlayRecording}
          onSeek={handleSeek}
        />
      )}

      {/* Share Options Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={shareModalVisible}
        onRequestClose={() => setShareModalVisible(false)}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShareModalVisible(false)}>
          <View style={styles.bottomSheetContainer}>
            <View style={styles.bottomSheet}>
              <View style={styles.bottomSheetHeader}>
                <Text style={styles.bottomSheetTitle}>Share Note</Text>
                <TouchableOpacity onPress={() => setShareModalVisible(false)}>
                  <Icon name="close" size={24} color="#333" />
                </TouchableOpacity>
              </View>

              <View style={styles.bottomSheetContent}>
                <TouchableOpacity
                  style={styles.shareOption}
                  onPress={() => {
                    setShareModalVisible(false);
                    generatePDF();
                  }}>
                  <View
                    style={[
                      styles.shareIconContainer,
                      {backgroundColor: '#E91E63'},
                    ]}>
                    <Icon name="file-pdf-box" size={24} color="#fff" />
                  </View>
                  <Text style={styles.shareOptionText}>Export as PDF</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.shareOption}
                  onPress={() => {
                    setShareModalVisible(false);
                    shareAsText();
                  }}>
                  <View
                    style={[
                      styles.shareIconContainer,
                      {backgroundColor: '#2196F3'},
                    ]}>
                    <Icon name="share-variant" size={24} color="#fff" />
                  </View>
                  <Text style={styles.shareOptionText}>Share as Text</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  noteTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  deleteButton: {
    marginLeft: 10,
    marginTop: -5,
  },
  noteHeaderContainer: {
    borderBottomWidth: 0.5,
    borderBottomColor: '#D2D2D2',
    paddingBottom: 10,
    marginBottom: 10,
  },
  noteHeader: {
    marginLeft: 20,
    marginRight: 20,
    paddingTop: 16,
    paddingBottom: 10,
    marginBottom: 10,
  },
  noteTitle: {
    fontSize: 22,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#212636',
    marginBottom: 8,
    flex: 1,
  },
  noteDate: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#21263690',
    marginBottom: 8,
  },
  durationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  durationText: {
    fontSize: 12,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#21263690',
    marginLeft: 6,
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  tabButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: '#f0f0f0',
  },
  activeTabButton: {
    backgroundColor: theme.colors.primary,
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  activeTabButtonText: {
    color: '#fff',
  },
  contentContainerFixed: {
    flex: 1,
    marginHorizontal: 20,
    marginBottom: 16,
    overflow: 'hidden',
    height: 100,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    // paddingBottom: 20,
  },

  audioPlayerWrapper: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  audioPlayerContainer: {
    backgroundColor: '#4CAF50', // Green color like in your screenshot
    borderRadius: 12,
    padding: 16,
  },
  currentTimeText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  waveformContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  waveform: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 24,
    marginRight: 16,
  },
  waveformBar: {
    width: 3,
    backgroundColor: '#fff',
    borderRadius: 1.5,
    marginHorizontal: 2,
  },
  playButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginTop: 40,
  },
  transcriptContainer: {
    paddingVertical: 10,
  },
  transcriptSegment: {
    marginBottom: 16,
  },
  speakerName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: theme.colors.primary,
    marginBottom: 4,
  },
  speechBubble: {
    backgroundColor: '#f0f0f0',
    borderRadius: 12,
    padding: 12,
    maxWidth: '85%',
  },
  paragraphBubble: {
    backgroundColor: '#f0f0f0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  transcriptText: {
    fontSize: 16,
    lineHeight: 24,
    color: '#333',
  },
  comingSoonContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 40,
  },
  comingSoonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#666',
  },
  deleteIcon: {
    width: 24,
    height: 24,
  },
  clockIcon: {
    width: 24,
    height: 24,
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
  shareIcon: {
    width: 24,
    height: 24,
    tintColor: theme.icon.dark,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    justifyContent: 'flex-end',
  },
  bottomSheetContainer: {
    width: '100%',
    alignItems: 'center',
  },
  bottomSheet: {
    width: '100%',
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -3,
    },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 5,
  },
  bottomSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  bottomSheetTitle: {
    fontSize: 18,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#212636',
  },
  bottomSheetContent: {
    padding: 20,
  },
  shareOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  shareIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  shareOptionText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#212636',
  },
});

const markdownStyles = {
  heading1: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
    marginBottom: 10,
    // marginTop: 20,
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
  },
  strong: {
    fontWeight: '700',
    color: '#000',
  },
  bullet_list: {},
};
