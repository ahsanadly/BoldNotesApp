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
  ActivityIndicator,
} from 'react-native';
import {useSelector} from 'react-redux';
import {useRoute, useNavigation} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import Markdown from 'react-native-markdown-display';
import {theme} from '../constants/THEME';
import type {RootState} from '../store';
import RNHTMLtoPDF from 'react-native-html-to-pdf';
import Header from '../components/Header';
import {FONTS} from '../constants/fonts';
import Screen from '../components/Screen';
import {supabase} from '../lib/supabase';
import AudioPlayer from '../components/AudioPlayer';
import RNFS from 'react-native-fs';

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
  const [shareModalVisible, setShareModalVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [isShareAudioLoading, setIsShareAudioLoading] = useState(false);
  const [isDownloadAudioLoading, setIsDownloadAudioLoading] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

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
      setIsGeneratingPDF(true);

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

      setIsGeneratingPDF(false);
      if (file.filePath) {
        await Share.share({
          url:
            Platform.OS === 'ios' ? file.filePath : `file://${file.filePath}`,
          title: 'Share Note as PDF',
        });
        setShareModalVisible(false);
      } else {
        setIsGeneratingPDF(false);
        throw new Error('PDF file path not found');
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      Alert.alert('Error', 'Failed to generate PDF');
    } finally {
    }
  };

  const shareAsText = async () => {
    if (!currentNote?.summary) {
      Alert.alert('No Content', 'This note has no summary to share.');
      return;
    }

    try {
      // For iOS, we need to make sure we're using the right properties
      // For Android, message works fine
      const shareOptions =
        Platform.OS === 'ios'
          ? {
              message: currentNote.summary,
              title: 'Share Note Summary',
              url: currentNote.summary, // iOS sometimes needs this for text sharing
            }
          : {
              message: currentNote.summary,
              title: 'Share Note Summary',
            };

      // Close modal first to prevent UI issues
      setShareModalVisible(false);
      // Add a small delay to ensure modal is closed before share sheet opens
      setTimeout(async () => {
        const result = await Share.share(shareOptions);

        if (result.action === Share.sharedAction) {
          console.log('Content shared successfully');
        } else if (result.action === Share.dismissedAction) {
          console.log('Share was dismissed');
        }
      }, 300);
    } catch (error) {
      console.error('Error sharing text:', error);
      Alert.alert('Error', 'Failed to share text');
    }
  };

  const shareAudio = async () => {
    if (!currentNote?.audio_url) {
      Alert.alert('No Audio', 'This note has no audio recording to share.');
      return;
    }

    try {
      // Set loading state for this specific action
      setIsShareAudioLoading(true);

      // First download the file to a temporary location
      const fileName = `${currentNote.title.replace(/\s+/g, '_')}_audio.m4a`;
      const tempFilePath = `${RNFS.CachesDirectoryPath}/${fileName}`;

      const download = RNFS.downloadFile({
        fromUrl: currentNote.audio_url,
        toFile: tempFilePath,
        background: true,
      });

      const result = await download.promise;

      if (result.statusCode === 200) {
        // Now share the local file
        await Share.share({
          url: Platform.OS === 'ios' ? tempFilePath : `file://${tempFilePath}`,
          title: 'Share Audio Recording',
        });
        setShareModalVisible(false);
        // Clean up the temp file after sharing (optional)
        setTimeout(() => {
          RNFS.unlink(tempFilePath).catch(err =>
            console.log('Error cleaning temp file:', err),
          );
        }, 10000); // Clean up after 10 seconds
      } else {
        throw new Error(
          `Server responded with status code: ${result.statusCode}`,
        );
      }
    } catch (error) {
      console.error('Error sharing audio:', error);
      Alert.alert('Error', 'Failed to share audio recording');
    } finally {
      setIsShareAudioLoading(false);
    }
  };

  const downloadAudio = async () => {
    if (!currentNote?.audio_url) {
      Alert.alert('No Audio', 'This note has no audio recording to download.');
      return;
    }

    try {
      // Set loading state for this specific action
      setIsDownloadAudioLoading(true);

      const fileName = `${currentNote.title.replace(/\s+/g, '_')}_audio.m4a`;
      const downloadDest = `${RNFS.DocumentDirectoryPath}/${fileName}`;
      const options = {
        fromUrl: currentNote.audio_url,
        toFile: downloadDest,
        background: true,
        discretionary: true,
      };

      // Start the download
      const download = RNFS.downloadFile(options);
      const result = await download.promise;

      if (result.statusCode === 200) {
        setShareModalVisible(false);
        Alert.alert(
          'Download Complete',
          `Audio has been saved to your device as "${fileName}"`,
          [
            {
              text: 'OK',
              onPress: () => console.log('Audio download confirmed'),
            },
            Platform.OS === 'android'
              ? {
                  text: 'Open',
                  onPress: () => {
                    RNFS.android.actionViewIntent(
                      downloadDest,
                      'audio/mp4a-latm',
                    );
                  },
                }
              : null,
          ].filter(Boolean),
        );
      } else {
        throw new Error(
          `Server responded with status code: ${result.statusCode}`,
        );
      }
    } catch (error) {
      console.error('Error downloading audio:', error);
      Alert.alert('Error', 'Failed to download audio recording');
    } finally {
      setIsDownloadAudioLoading(false);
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
        return currentNote.transcript && currentNote.transcript.length > 0 ? (
          <View style={styles.transcriptContainer}>
            {renderTranscriptWithSpeakers(currentNote.transcript)}
          </View>
        ) : currentNote.text ? (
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

  const renderTranscriptWithSpeakers = transcript => {
    const speakerColors = {};
    const colors = [
      '#4CAF50',
      '#2196F3',
      '#FF9800',
      '#E91E63',
      '#9C27B0',
      '#00BCD4',
      '#795548',
      '#607D8B',
    ];

    transcript.forEach(segment => {
      if (!speakerColors[segment.speaker]) {
        const colorIndex = Object.keys(speakerColors).length % colors.length;
        speakerColors[segment.speaker] = colors[colorIndex];
      }
    });

    return (
      <>
        {transcript.map((segment, index) => (
          <View key={index} style={styles.transcriptSegmentWithAvatar}>
            <View
              style={[
                styles.speakerAvatar,
                {backgroundColor: speakerColors[segment.speaker]},
              ]}>
              <Text style={styles.speakerInitial}>
                {segment.speaker.charAt(0)}
              </Text>
            </View>
            <View style={styles.transcriptContentContainer}>
              <View style={styles.speechBubble}>
                <Text style={styles.transcriptText}>{segment.text}</Text>
              </View>
            </View>
          </View>
        ))}
      </>
    );
  };

  // Helper function to format transcript text
  const formatTranscript = text => {
    if (!text) return null;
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
            currentSegment.content.push(content);
          }
        } else if (line.trim() && currentSegment) {
          currentSegment.content.push(line.trim());
        }
      });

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
          <Text style={styles.noteTitle} numberOfLines={2} ellipsizeMode="tail">
            {currentNote.title}
          </Text>
          <Text style={styles.noteDate}>
            {new Date(currentNote.created_at).toLocaleDateString('en-US', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </Text>
        </View>
        <View style={styles.durationContainer}>
          <View style={styles.durationInfo}>
            <Image
              source={require('../assets/Icons/Clock.png')}
              style={styles.clockIcon}
            />
            <Text style={styles.durationText}>{formatDuration(duration)}</Text>
          </View>
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => handleDelete()}>
            <Image
              source={require('../assets/Icons/Bin.png')}
              style={styles.deleteIcon}
            />
          </TouchableOpacity>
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
          showsVerticalScrollIndicator={false}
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
                    generatePDF();
                  }}>
                  <View
                    style={[
                      styles.shareIconContainer,
                      {backgroundColor: '#E91E63'},
                    ]}>
                    {isGeneratingPDF ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Icon name="file-pdf-box" size={24} color="#fff" />
                    )}
                  </View>
                  <Text style={styles.shareOptionText}>
                    {isGeneratingPDF ? 'Generating PDF...' : 'Export as PDF'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.shareOption}
                  onPress={() => {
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

                {currentNote?.audio_url && (
                  <>
                    <TouchableOpacity
                      style={styles.shareOption}
                      disabled={isShareAudioLoading}
                      onPress={() => {
                        shareAudio();
                      }}>
                      <View
                        style={[
                          styles.shareIconContainer,
                          {backgroundColor: '#FF9800'},
                        ]}>
                        {isShareAudioLoading ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Icon name="share" size={24} color="#fff" />
                        )}
                      </View>
                      <Text style={styles.shareOptionText}>
                        {isShareAudioLoading
                          ? 'Preparing audio...'
                          : 'Share Audio'}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.shareOption}
                      disabled={isDownloadAudioLoading}
                      onPress={() => {
                        downloadAudio();
                      }}>
                      <View
                        style={[
                          styles.shareIconContainer,
                          {backgroundColor: '#4CAF50'},
                        ]}>
                        {isDownloadAudioLoading ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Icon name="download" size={24} color="#fff" />
                        )}
                      </View>
                      <Text style={styles.shareOptionText}>
                        {isDownloadAudioLoading
                          ? 'Downloading...'
                          : 'Download Audio'}
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {isLoading && (
        <View style={styles.loadingOverlay}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={styles.loadingText}>{loadingMessage}</Text>
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f8f8',
  },
  noteTitleContainer: {
    width: '100%',
  },
  deleteButton: {
    padding: 5,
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
    width: '100%',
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
    justifyContent: 'space-between',
  },
  durationInfo: {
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
    maxWidth: '100%',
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
  loadingOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingContainer: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#333',
    marginTop: 10,
  },
  transcriptSegmentWithAvatar: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  speakerAvatar: {
    width: 30,
    height: 30,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  speakerInitial: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#fff',
  },
  transcriptContentContainer: {
    flex: 1,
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
  heading3: {
    fontSize: 18,
    fontWeight: '700',
    color: '#444',
    marginTop: 14,
    marginBottom: 6,
  },
  heading4: {
    fontSize: 16,
    fontWeight: '700',
    color: '#222',
    marginTop: 10,
    marginBottom: 4,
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
