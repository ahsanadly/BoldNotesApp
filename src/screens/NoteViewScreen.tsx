/* eslint-disable react-hooks/exhaustive-deps */
import type {RouteProp} from '@react-navigation/native';
import {
  NavigationProp,
  ParamListBase,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import * as Sentry from '@sentry/react-native';
import React, {useEffect, useMemo, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import Markdown from 'react-native-markdown-display';
import Modal from 'react-native-modal';
import Toast from 'react-native-toast-message';
import Icon from 'react-native-vector-icons/FontAwesome';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useDispatch, useSelector} from 'react-redux';
import BookmarkIcon from '../assets/Icons/Bookmark.png';
import BookmarkUnfilledIcon from '../assets/Icons/BookmarkUnfilled.png';
import DotsIcon from '../assets/Icons/Menu.png';
import ShareIcon from '../assets/Icons/Share.png';
import URLIcon from '../assets/Icons/URL.png';
import AIChat, {Message} from '../components/AIChat';
import AIDataConsentModal from '../components/AIDataConsentModal';
import AudioPlayer from '../components/AudioPlayer';
import CollectionManager from '../components/CollectionManager';
import Header from '../components/Header';
import LogoHeader from '../components/Header/LogoHeader';
import Screen from '../components/Screen';
import ShareNoteModal from '../components/ShareNoteModal';
import {FONTS} from '../constants/fonts';
import {SAMPLE_NOTE} from '../constants/sampleNote';
import {theme} from '../constants/THEME';
import {useAIDataConsent} from '../hooks/useAIDataConsent';
import {useCollectionManager} from '../hooks/useCollectionManager';
import {useShareNote} from '../hooks/useShareNote';
import {formatMarkdownHeadings} from '../lib/markdown.helper';
import {supabase} from '../lib/supabase';
import {requestReview} from '../native/StoreReviewModule';
import type {RootState} from '../store';
import {Note, setNotes} from '../store/slices/notesSlice';
import {askGeminiAboutNote} from '../utils/geminiChat';
import {generateSummary} from '../utils/generateGeminiSummary';
import {reSummarizeNote} from '../utils/resyncNote';

const APP_STORE_ID = '6745902872';

type RootStackParamList = {
  NoteView: {noteId: string};
};

type NoteViewScreenRouteProp = RouteProp<RootStackParamList, 'NoteView'>;

const TabContent = ({
  activeTab,
  currentNote,
  messages,
  isChatLoading,
  setMessages,
  setIsChatLoading,
  setShowFeedbackModal,
  setShowReviewModal,
  setShowAddToFolderAlert,
  isSampleNote,
  onReSummarize,
  notesLanguage,
  customVocabulary,
  defaultMeetingDescription,
  setShowReSummarizeModal,
  isReSummarizing,
}: {
  activeTab: string;
  currentNote: Note;
  messages: Message[];
  isChatLoading: boolean;
  setMessages: (
    messages: Message[] | ((prevMessages: Message[]) => Message[]),
  ) => void;
  setIsChatLoading: (isChatLoading: boolean) => void;
  setShowFeedbackModal: (showFeedbackModal: boolean) => void;
  setShowReviewModal: (showReviewModal: boolean) => void;
  setShowAddToFolderAlert: (showAddToFolderAlert: boolean) => void;
  isSampleNote: boolean;
  onReSummarize: () => void;
  notesLanguage: string;
  customVocabulary: string;
  defaultMeetingDescription: string;
  setShowReSummarizeModal: (showReSummarizeModal: boolean) => void;
  isReSummarizing: boolean;
}) => {
  const {t} = useTranslation();
  const user = useSelector((state: RootState) => state.auth.user);
  const [isSavingFeedback, setIsSavingFeedback] = useState(false);
  const [isRegeneratingSummary, setIsRegeneratingSummary] = useState(false);
  const {showConsentModal, requireConsent, handleConsent, handleDecline} =
    useAIDataConsent();
  const pendingMessageRef = React.useRef<string | null>(null);

  const dispatch = useDispatch();
  const notes = useSelector((state: RootState) => state.notes.notes);

  const renderTranscriptWithSpeakers = useMemo(() => {
    return (transcript: any) => {
      const speakerColors: any = {};
      const colors = [
        theme.colors.primary,
        '#2196F3',
        '#FF9800',
        '#E91E63',
        '#9C27B0',
        '#00BCD4',
        '#795548',
        '#607D8B',
      ];

      transcript.forEach((segment: any) => {
        if (!speakerColors[segment.speaker]) {
          const colorIndex = Object.keys(speakerColors).length % colors.length;
          speakerColors[segment.speaker] = colors[colorIndex];
        }
      });

      return (
        <>
          {transcript.map((segment: any, index: number) => (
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
  }, []);

  const doSendMessage = async (message: string) => {
    if (!currentNote?.id || !user?.id) return;

    try {
      const userMessage: Message = {
        id: Date.now().toString(),
        text: message,
        sender: 'user',
        timestamp: new Date(),
      };

      // Only save to Supabase if not a sample note
      if (!isSampleNote) {
        const {error: userMessageError} = await supabase
          .from('chat_messages')
          .insert({
            note_id: currentNote.id,
            user_id: user.id,
            text: message,
            sender: 'user',
            timestamp: userMessage.timestamp,
          });
        if (userMessageError) throw userMessageError;
      }

      setMessages((prevMessages: Message[]) => [...prevMessages, userMessage]);
      setIsChatLoading(true);

      // Call Gemini with context
      const aiText = await askGeminiAboutNote({
        summary: currentNote?.summary,
        transcript: currentNote?.transcript
          ? Array.isArray(currentNote.transcript)
            ? currentNote.transcript
                .map(
                  seg => `${seg.speaker ? seg.speaker + ': ' : ''}${seg.text}`,
                )
                .join('\n')
            : currentNote.transcript
          : currentNote?.text,
        question: message,
      });

      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: aiText || "I'm sorry, I couldn't find an answer.",
        sender: 'ai',
        timestamp: new Date(),
      };

      // Only save to Supabase if not a sample note
      if (!isSampleNote) {
        const {error: aiMessageError} = await supabase
          .from('chat_messages')
          .insert({
            note_id: currentNote.id,
            user_id: user.id,
            text: aiMessage.text,
            sender: 'ai',
            timestamp: aiMessage.timestamp,
          });
        if (aiMessageError) {
          throw aiMessageError;
        }
      }

      setMessages((prevMessages: Message[]) => [...prevMessages, aiMessage]);
      setIsChatLoading(false);
    } catch (error) {
      console.error('Error in chat:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'note-view',
          action: 'chat-message',
        },
        extra: {
          noteId: currentNote.id,
        },
      });

      setIsChatLoading(false);
      const errorMessage: Message = {
        id: (Date.now() + 2).toString(),
        text: 'Sorry, something went wrong. Please try again.',
        sender: 'ai',
        timestamp: new Date(),
      };
      setMessages((prevMessages: Message[]) => [...prevMessages, errorMessage]);
    }
  };

  const handleSendMessage = (message: string) => {
    pendingMessageRef.current = message;
    requireConsent(() => doSendMessage(message));
  };

  const formatTranscript = (text: any) => {
    if (!text) {
      return null;
    }
    const hasStructuredSpeakers = /^([A-Za-z0-9\s]+):\s/m.test(text);

    if (hasStructuredSpeakers) {
      // Process as a multi-speaker transcript
      const lines = text.split('\n');
      let currentSpeaker = '';
      let segments: any[] = [];
      let currentSegment: any = null;

      lines.forEach((line: any) => {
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
                {segment.content.map((line: any, lineIndex: number) => (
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
          {paragraphs.map((paragraph: any, index: number) => (
            <View key={index} style={styles.paragraphBubble}>
              <Text style={styles.transcriptText}>{paragraph.trim()}</Text>
            </View>
          ))}
        </>
      );
    }
  };

  const handleRegenerateSummary = async () => {
    if (!currentNote?.id) return;

    setIsRegeneratingSummary(true);
    try {
      // Get transcript text from current note
      let transcriptText = '';

      if (currentNote.transcript && currentNote.transcript.length > 0) {
        // Use structured transcript
        transcriptText = currentNote.transcript
          .map(
            (seg: any) => `${seg.speaker ? seg.speaker + ': ' : ''}${seg.text}`,
          )
          .join('\n');
      } else if (currentNote.text) {
        // Use plain text transcript
        transcriptText = currentNote.text;
      } else {
        throw new Error('No transcript available for regeneration');
      }

      // Generate new summary
      const summaryResult = await generateSummary(
        transcriptText,
        notesLanguage,
      );

      if (summaryResult.markdown === 'Error') {
        throw new Error('Failed to generate summary');
      }

      // Update the note in Supabase
      const {error: updateError} = await supabase
        .from('notes')
        .update({
          summary: summaryResult.markdown,
          title: summaryResult.heading || currentNote.title,
        })
        .eq('id', currentNote.id);

      if (updateError) throw updateError;

      // Update local state
      const updatedNote = {
        ...currentNote,
        summary: summaryResult.markdown,
        title: summaryResult.heading || currentNote.title,
      };

      // Update notes in Redux store
      const updatedNotes = notes.map(note =>
        note.id === currentNote.id ? updatedNote : note,
      );
      dispatch(setNotes(updatedNotes));

      Toast.show({
        type: 'success',
        text1: 'Summary regenerated successfully',
        position: 'bottom',
        visibilityTime: 3500,
      });
    } catch (error) {
      console.error('Error regenerating summary:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'note-view',
          action: 'regenerate-summary',
        },
        extra: {
          noteId: currentNote.id,
        },
      });

      Toast.show({
        type: 'error',
        text1: 'Failed to regenerate summary. Please try again.',
        position: 'bottom',
        visibilityTime: 3500,
      });
    } finally {
      setIsRegeneratingSummary(false);
    }
  };

  switch (activeTab) {
    case 'summary':
      if (currentNote.summary === 'Error') {
        return (
          <View style={styles.errorContainer}>
            <View style={styles.errorContent}>
              <MaterialIcon
                name="restart"
                size={48}
                color="#FF3B30"
                style={styles.errorIcon}
              />
              <Text style={styles.errorTitle}>
                {t('summary_generation_failed')}
              </Text>
              <Text style={styles.errorMessage}>
                {t('summary_generation_failed_message')}
              </Text>
              <TouchableOpacity
                style={[
                  styles.retryButton,
                  isRegeneratingSummary && styles.retryButtonDisabled,
                ]}
                onPress={handleRegenerateSummary}
                disabled={isRegeneratingSummary}>
                {isRegeneratingSummary ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.retryButtonText}>{t('try_again')}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        );
      }
      return currentNote.summary ? (
        <View style={styles.summaryContainer}>
          <ScrollView
            style={styles.scrollView}
            nestedScrollEnabled={true}
            scrollEnabled={true}
            showsVerticalScrollIndicator={false}
            bounces={true}>
            <Markdown style={markdownStyles}>
              {formatMarkdownHeadings(currentNote.summary)}
            </Markdown>
            {currentNote.summary !== 'Error' && (
              <View style={styles.feedbackContainer}>
                <Text style={styles.feedbackPrompt}>How did we do?</Text>
                <View style={styles.feedbackButtons}>
                  <TouchableOpacity
                    style={[styles.feedbackButton, {borderColor: '#FF3B30'}]}
                    onPress={() => setShowFeedbackModal(true)}>
                    <MaterialIcon name="thumb-down" size={28} color="#FF3B30" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.feedbackButton,
                      {borderColor: '#4CD964', marginLeft: 12},
                      isSavingFeedback && styles.feedbackButtonDisabled,
                    ]}
                    onPress={async () => {
                      if (isSavingFeedback) return;
                      setIsSavingFeedback(true);
                      try {
                        // Check if user has already given satisfied feedback
                        const hasSatisfiedFeedback =
                          await hasGivenSatisfiedFeedback(user?.id);

                        // Record positive feedback
                        const {error} = await supabase.from('feedback').insert({
                          user_id: user?.id,
                          note_id: currentNote?.id,
                          feedback_text: 'Satisfied',
                        });

                        if (error) throw error;

                        // Only show review modal if user hasn't given satisfied feedback before
                        if (!hasSatisfiedFeedback) {
                          setShowReviewModal(true);
                        } else {
                          Toast.show({
                            type: 'success',
                            text1: 'Thank you for your feedback!',
                            position: 'bottom',
                            visibilityTime: 3500,
                          });
                        }
                      } catch (error) {
                        console.error('Error recording feedback:', error);
                        Sentry.captureException(error, {
                          tags: {
                            component: 'note-view',
                            action: 'record-positive-feedback',
                          },
                          extra: {
                            noteId: currentNote?.id,
                          },
                        });
                        // Don't show review modal on error
                      } finally {
                        setIsSavingFeedback(false);
                      }
                    }}
                    disabled={isSavingFeedback}>
                    {isSavingFeedback ? (
                      <ActivityIndicator size="small" color="#4CD964" />
                    ) : (
                      <MaterialIcon name="thumb-up" size={28} color="#4CD964" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
            {/* {!isSampleNote &&
              currentNote.summary !== 'Error' &&
              ((currentNote.transcript && currentNote.transcript.length > 0) ||
                currentNote.text) && (
                <View style={styles.reSummarizeContainer}>
                  <TouchableOpacity
                    style={styles.reSummarizeButton}
                    onPress={() => setShowReSummarizeModal(true)}>
                    <MaterialIcon name="refresh" size={20} color="#FFFFFF" />
                    <Text style={styles.reSummarizeButtonText}>
                      Re-summarize with current settings
                    </Text>
                  </TouchableOpacity>
                </View>
              )} */}
          </ScrollView>

          {/* Loading overlay when re-summarizing */}
          {isReSummarizing && (
            <View style={styles.summaryLoadingOverlay}>
              <View style={styles.summaryLoadingContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={styles.summaryLoadingText}>
                  Re-summarizing with current settings...
                </Text>
              </View>
            </View>
          )}
        </View>
      ) : (
        <Text style={styles.emptyMessage}>{t('no_summary_available')}</Text>
      );
    case 'transcript':
      return currentNote.transcript && currentNote.transcript.length > 0 ? (
        <ScrollView
          style={styles.scrollView}
          nestedScrollEnabled={true}
          scrollEnabled={true}
          showsVerticalScrollIndicator={false}
          bounces={true}>
          <View style={styles.transcriptContainer}>
            {renderTranscriptWithSpeakers(currentNote.transcript)}
          </View>
        </ScrollView>
      ) : currentNote.text ? (
        <ScrollView
          style={styles.scrollView}
          nestedScrollEnabled={true}
          scrollEnabled={true}
          showsVerticalScrollIndicator={false}
          bounces={true}>
          <View style={styles.transcriptContainer}>
            {formatTranscript(currentNote.text)}
          </View>
        </ScrollView>
      ) : (
        <Text style={styles.emptyMessage}>
          There was no transcript available
        </Text>
      );
    case 'chat':
      return (
        <View style={styles.chatContainer}>
          <AIDataConsentModal
            isVisible={showConsentModal}
            onConsent={() => {
              handleConsent(() => {
                if (pendingMessageRef.current) {
                  doSendMessage(pendingMessageRef.current);
                  pendingMessageRef.current = null;
                }
              });
            }}
            onDecline={handleDecline}
          />
          <AIChat
            messages={messages}
            onSendMessage={handleSendMessage}
            isLoading={isChatLoading}
            isSampleNote={isSampleNote}
          />
        </View>
      );
    default:
      return null;
  }
};

const openAppStoreReview = async () => {
  try {
    await Linking.openURL(
      `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`,
    );
  } catch (error) {
    console.error('Error opening App Store:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'note-view',
        action: 'open-app-store',
      },
    });
  }
};

// Add this function before the NoteViewScreen component
const hasGivenSatisfiedFeedback = async (userId: string): Promise<boolean> => {
  try {
    const {data, error} = await supabase
      .from('feedback')
      .select('id')
      .eq('user_id', userId)
      .eq('feedback_text', 'Satisfied')
      .limit(1);

    if (error) throw error;
    return data && data.length > 0;
  } catch (error) {
    console.error('Error checking satisfied feedback:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'note-view',
        action: 'check-satisfied-feedback',
      },
    });
    return false;
  }
};

export default function NoteViewScreen() {
  const route = useRoute<NoteViewScreenRouteProp>();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const notes = useSelector((state: RootState) => state.notes.notes);
  const notesLanguage = useSelector(
    (state: RootState) => state.settings.notesLanguage,
  );
  const customVocabulary = useSelector(
    (state: RootState) => state.settings.customVocabulary,
  );
  const defaultMeetingDescription = useSelector(
    (state: RootState) => state.settings.defaultMeetingDescription,
  );
  // If the noteId is the sample note, use the sample note directly
  const isSampleNote = route.params.noteId === SAMPLE_NOTE.id;
  const currentNote = isSampleNote
    ? SAMPLE_NOTE
    : notes.find(note => note.id === route.params.noteId);
  const [audioRecorderPlayer] = useState(new AudioRecorderPlayer());
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentPosition, setCurrentPosition] = useState(0);
  const [duration, setDuration] = useState(currentNote?.duration || 0);
  const [activeTab, setActiveTab] = useState('summary');
  const folders = useSelector((state: RootState) => state.folders.folders);
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const [showMenu, setShowMenu] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [isPublicNoteLoading, setIsPublicNoteLoading] = useState(false);
  const {t} = useTranslation();

  // Use the new collection manager hook
  const {
    showCollectionModal,
    noteFolderIds,
    isFolderStatusLoading,
    openCollectionModal,
    closeCollectionModal,
    handleCollectionChange,
    fetchNoteFolders,
  } = useCollectionManager({
    noteId: currentNote?.id || '',
    isSampleNote,
  });

  const {
    isModalVisible,
    isGeneratingPDF,
    isShareAudioLoading,
    isDownloadAudioLoading,
    isShareTranscriptLoading,
    currentOptions,
    openShareModal,
    closeShareModal,
    generatePDF,
    shareAsText,
    shareAudio,
    downloadAudio,
    shareTranscript,
    shareURL,
  } = useShareNote();

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [isLoadingFeedback, setIsLoadingFeedback] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState<boolean>(false);
  const [messageAlert, setMessageAlert] = useState('');
  const [messageAlertVisible, setMessageAlertVisible] = useState(false);
  const [showReSummarizeModal, setShowReSummarizeModal] = useState(false);
  const [isReSummarizing, setIsReSummarizing] = useState(false);

  useEffect(() => {
    // Track note view
    Sentry.addBreadcrumb({
      category: 'notes',
      message: 'Viewed note details',
      level: 'info',
      data: {
        noteId: route.params.noteId,
        noteTitle: currentNote?.title,
      },
    });

    return () => {
      if (isPlaying) {
        try {
          audioRecorderPlayer.stopPlayer();
          audioRecorderPlayer.removePlayBackListener();
        } catch (error) {
          console.error('Error cleaning up audio player:', error);
          Sentry.captureException(error, {
            tags: {
              component: 'note-view',
              action: 'cleanup-audio',
            },
            extra: {
              noteId: route.params.noteId,
            },
          });
        }
      }
    };
  }, [isPlaying, audioRecorderPlayer, route.params.noteId, currentNote?.title]);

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
      Sentry.captureMessage('Attempted to play recording with no audio URL', {
        level: 'warning',
        tags: {
          component: 'note-view',
          action: 'play-recording',
        },
        extra: {
          noteId: route.params.noteId,
        },
      });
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
      Sentry.captureException(error, {
        tags: {
          component: 'note-view',
          action: 'play-recording',
        },
        extra: {
          noteId: route.params.noteId,
          audioUrl: currentNote.audio_url,
        },
      });
      setIsPlaying(false);
    }
  };

  const handleSeek = async (value: number) => {
    try {
      await audioRecorderPlayer.seekToPlayer(value * 1000);
    } catch (error) {
      console.error('Error seeking audio:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'note-view',
          action: 'seek-audio',
        },
        extra: {
          noteId: route.params.noteId,
          seekPosition: value,
        },
      });
    }
  };

  // Show only the welcome message initially
  useEffect(() => {
    setMessages([]);
  }, [currentNote?.id]);

  const fetchChatMessages = async () => {
    if (!currentNote?.id) return;

    try {
      const {data, error} = await supabase
        .from('chat_messages')
        .select('*')
        .eq('note_id', currentNote.id)
        .order('timestamp', {ascending: true});

      if (error) throw error;

      if (data && data.length > 0) {
        // Convert the database messages to our Message type
        const loadedMessages: Message[] = data.map(msg => ({
          id: msg.id,
          text: msg.text,
          sender: msg.sender as 'user' | 'ai',
          timestamp: new Date(msg.timestamp),
        }));
        setMessages(loadedMessages);
      } else {
        // Show welcome message if no messages exist
        setMessages([
          {
            id: 'welcome',
            text: t('ai_assistant_message'),
            sender: 'ai',
            timestamp: new Date(),
          },
        ]);
      }
    } catch (error) {
      console.error('Error loading chat messages:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'note-view',
          action: 'load-chat-messages',
        },
        extra: {
          noteId: currentNote.id,
        },
      });
    }
  };

  useEffect(() => {
    if (isSampleNote) {
      setMessages([
        {
          id: 'welcome',
          text: t('ai_assistant_message'),
          sender: 'ai',
          timestamp: new Date(),
        },
      ]);
    } else {
      fetchChatMessages();
    }
  }, [currentNote?.id]);

  const handleUpdateTitle = async () => {
    if (!newTitle.trim() || !currentNote?.id) return;

    try {
      const {error} = await supabase
        .from('notes')
        .update({title: newTitle.trim()})
        .eq('id', currentNote.id);

      if (error) throw error;

      // Update local state
      const updatedNote = {...currentNote, title: newTitle.trim()};
      const updatedNotes = notes.map(note =>
        note.id === currentNote.id ? updatedNote : note,
      );
      dispatch(setNotes(updatedNotes));

      setShowMenu(false);
      setIsEditingTitle(false);
      setNewTitle('');

      Toast.show({
        type: 'success',
        text1: 'Title updated successfully',
        position: 'bottom',
        visibilityTime: 3500,
      });
    } catch (error) {
      console.error('Error updating title:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'note-view',
          action: 'update-title',
        },
        extra: {
          noteId: currentNote.id,
        },
      });
      Toast.show({
        type: 'error',
        text1: 'Failed to update title',
        position: 'bottom',
        visibilityTime: 3500,
      });
    }
  };

  const handleTogglePublicNote = async () => {
    if (!currentNote?.id || isSampleNote) return;

    setIsPublicNoteLoading(true);
    try {
      const newPublicStatus = !currentNote.public_note;

      const {error} = await supabase
        .from('notes')
        .update({public_note: newPublicStatus})
        .eq('id', currentNote.id);

      if (error) throw error;

      // Update local state
      const updatedNote = {...currentNote, public_note: newPublicStatus};
      const updatedNotes = notes.map(note =>
        note.id === currentNote.id ? updatedNote : note,
      );
      dispatch(setNotes(updatedNotes));
      setMessageAlertVisible(true);
      setMessageAlert(
        newPublicStatus
          ? 'Note made public, you can share it now!'
          : 'Note made private',
      );
      setTimeout(() => {
        setMessageAlertVisible(false);
        setMessageAlert('');
      }, 2000);
    } catch (error) {
      console.error('Error toggling public note:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'note-view',
          action: 'toggle-public-note',
        },
        extra: {
          noteId: currentNote.id,
        },
      });
      Toast.show({
        type: 'error',
        text1: 'Failed to update note visibility',
        position: 'bottom',
        visibilityTime: 2000,
      });
    } finally {
      setIsPublicNoteLoading(false);
    }
  };

  useEffect(() => {
    if (!__DEV__) {
      requestReview();
    }
  }, [user?.id]);

  if (!currentNote) {
    Sentry.captureMessage('Note not found', {
      level: 'error',
      tags: {
        component: 'note-view',
      },
      extra: {
        noteId: route.params.noteId,
        availableNoteIds: notes.map(note => note.id),
      },
    });

    return (
      <View style={styles.container}>
        <Text>Note not found</Text>
      </View>
    );
  }

  const handleDelete = () => {
    Alert.alert(t('delete_note'), t('delete_note_description'), [
      {
        text: t('cancel'),
        style: 'cancel',
      },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            // Track deletion attempt
            Sentry.addBreadcrumb({
              category: 'notes',
              message: 'Note deletion initiated',
              level: 'info',
              data: {
                noteId: currentNote.id,
                noteTitle: currentNote.title,
              },
            });

            const {error: noteError} = await supabase
              .from('notes')
              .delete()
              .eq('id', currentNote.id);

            if (noteError) {
              throw noteError;
            }

            const {error: storageError} = await supabase.storage
              .from('recordings')
              .remove([`${currentNote.id}.m4a`]);

            if (storageError) {
              throw storageError;
            }

            navigation.goBack();
          } catch (error) {
            console.error('Error deleting note:', error);
            Sentry.captureException(error, {
              tags: {
                component: 'note-view',
                action: 'delete-note',
              },
              extra: {
                noteId: currentNote.id,
              },
            });
            Alert.alert('Error', 'Failed to delete note');
          }
        },
      },
    ]);
  };

  const handleSubmitFeedback = async () => {
    if (!feedbackText.trim()) {
      Toast.show({
        type: 'error',
        text1: 'Please enter your feedback',
        position: 'bottom',
        visibilityTime: 2000,
      });
      return;
    }

    setIsLoadingFeedback(true);
    try {
      const {error} = await supabase.from('feedback').insert({
        user_id: user?.id,
        note_id: currentNote?.id,
        feedback_text: feedbackText.trim(),
      });

      if (error) throw error;

      Toast.show({
        type: 'success',
        text1: 'Thanks for your feedback!',
        position: 'bottom',
        visibilityTime: 2000,
      });
      setShowFeedbackModal(false);
      setFeedbackText('');
    } catch (error) {
      console.error('Error submitting feedback:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'note-view',
          action: 'submit-feedback',
        },
        extra: {
          noteId: currentNote?.id,
        },
      });
      Toast.show({
        type: 'error',
        text1: 'Failed to submit feedback. Please try again.',
        position: 'bottom',
        visibilityTime: 2000,
      });
    } finally {
      setIsLoadingFeedback(false);
    }
  };

  const handleClearChatHistory = async () => {
    if (!currentNote?.id || !user?.id) return;

    try {
      // Delete all chat messages from Supabase
      const {error} = await supabase
        .from('chat_messages')
        .delete()
        .eq('note_id', currentNote.id)
        .eq('user_id', user.id);

      if (error) throw error;

      // Reset messages to just the welcome message
      setMessages([
        {
          id: 'welcome',
          text: t('ai_assistant_message'),
          sender: 'ai',
          timestamp: new Date(),
        },
      ]);

      Toast.show({
        type: 'success',
        text1: 'Chat history cleared',
        position: 'bottom',
        visibilityTime: 2000,
      });
    } catch (error) {
      console.error('Error clearing chat history:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'note-view',
          action: 'clear-chat-history',
        },
        extra: {
          noteId: currentNote.id,
        },
      });
      Toast.show({
        type: 'error',
        text1: 'Failed to clear chat history',
        position: 'bottom',
        visibilityTime: 2000,
      });
    }
  };

  const handleReSummarize = async () => {
    if (!currentNote?.id) return;

    setIsReSummarizing(true);
    setShowReSummarizeModal(false);

    // Show feedback that re-summarization is in progress
    setMessageAlert('Re-summarizing your note with current settings...');
    setMessageAlertVisible(true);

    const result = await reSummarizeNote(
      currentNote,
      notesLanguage,
      customVocabulary,
      defaultMeetingDescription,
      supabase,
      dispatch,
      setNotes,
      notes,
    );

    // Hide the progress message
    setMessageAlertVisible(false);
    setMessageAlert('');

    if (result.success) {
      setMessageAlert('Note re-summarized successfully with current settings');
      setMessageAlertVisible(true);
      setTimeout(() => {
        setMessageAlertVisible(false);
        setMessageAlert('');
      }, 3000);
    } else {
      setMessageAlert('Failed to re-summarize note. Please try again.');
      setMessageAlertVisible(true);
      setTimeout(() => {
        setMessageAlertVisible(false);
        setMessageAlert('');
      }, 3000);
    }

    setIsReSummarizing(false);
  };

  return (
    <KeyboardAvoidingView
      style={{flex: 1}}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen style={styles.container}>
        <View style={styles.mainHeaderContainer}>
          <View style={styles.mainHeaderContainer}>
            <Header
              title={t('insights')}
              onBackPress={() => navigation.goBack()}
              titleStyle={styles.headerTitle}
              backIconStyle={styles.headerBackIcon}
              backButtonStyle={styles.headerBackButton}
              showBackButton
              showRightComponent
              middleContent={<LogoHeader />}
              rightComponent={
                <View style={styles.headerRightContainer}>
                  <TouchableOpacity
                    onPress={() => {
                      try {
                        openShareModal({
                          id: currentNote.id,
                          summary: currentNote.summary,
                          audioUrl: currentNote.audio_url,
                          title: currentNote.title,
                          transcript: currentNote.transcript,
                        });
                      } catch (error) {
                        console.error('Error opening share modal:', error);
                        Sentry.captureException(error, {
                          tags: {
                            component: 'note-view',
                            action: 'open-share-modal',
                          },
                        });
                      }
                    }}
                    style={styles.minu5Margin}>
                    <Image source={ShareIcon} style={styles.shareIcon} />
                  </TouchableOpacity>
                  {!isSampleNote && (
                    <TouchableOpacity
                      onPress={() => setShowMenu(true)}
                      style={styles.minu5Margin}>
                      <Image source={DotsIcon} style={styles.dotsIcon} />
                    </TouchableOpacity>
                  )}
                </View>
              }
            />
          </View>
          <View style={styles.noteHeader}>
            <View style={styles.noteHeaderContainer}>
              <Text style={styles.noteTitle}>{currentNote.title}</Text>
              <View style={styles.noteDateContainer}>
                <View style={styles.noteDateInfo}>
                  <Text style={styles.noteDate}>
                    {new Date(currentNote.created_at || '').toLocaleDateString(
                      'en-US',
                      {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      },
                    )}
                  </Text>
                  {duration ? (
                    <View style={styles.durationInfo}>
                      <Image
                        source={require('../assets/Icons/Clock.png')}
                        style={styles.clockIcon}
                      />
                      <Text style={styles.durationText}>
                        {formatDuration(duration)}
                      </Text>
                    </View>
                  ) : undefined}
                </View>
                {!isSampleNote && (
                  <View style={styles.buttonsContainer}>
                    <TouchableOpacity
                      disabled={isFolderStatusLoading}
                      onPress={() => {
                        openCollectionModal();
                      }}
                      style={[
                        styles.bookmarkContainer,
                        // {
                        //   backgroundColor:
                        //     noteFolderIds.length > 0 ? '#fff' : '#e4e4e4',
                        // },
                      ]}>
                      {isFolderStatusLoading ? (
                        <View style={styles.activityContainer}>
                          <ActivityIndicator size="small" color={'#FFF'} />
                        </View>
                      ) : (
                        <Image
                          source={
                            noteFolderIds.length > 0
                              ? BookmarkIcon
                              : BookmarkUnfilledIcon
                          }
                          style={styles.bookmarkIcon}
                        />
                      )}
                    </TouchableOpacity>
                    {currentNote.public_note && (
                      <TouchableOpacity
                        disabled={isPublicNoteLoading}
                        onPress={() => shareURL(currentNote.id)}
                        style={[styles.urlContainer]}>
                        {isPublicNoteLoading ? (
                          <View style={styles.activityContainer}>
                            <ActivityIndicator size="small" color={'#FFF'} />
                          </View>
                        ) : (
                          <Image
                            source={URLIcon}
                            style={styles.urlIcon}
                            tintColor={
                              currentNote.public_note
                                ? theme.colors.primary
                                : '#fff'
                            }
                          />
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            </View>
          </View>
        </View>

        <View style={styles.tabContainer}>
          {[
            {name: t('summary'), key: 'summary'},
            {
              name: t('transcript'),
              key: 'transcript',
            },
            {name: t('chat'), key: 'chat'},
          ].map(tab =>
            tab ? (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.tabButton,
                  activeTab === tab.key && styles.activeTabButton,
                ]}
                onPress={() => setActiveTab(tab.key)}>
                <Text
                  style={[
                    styles.tabButtonText,
                    activeTab === tab.key && styles.activeTabButtonText,
                  ]}>
                  {tab.name}
                </Text>
              </TouchableOpacity>
            ) : undefined,
          )}
        </View>

        <View
          style={[
            styles.contentContainerFixed,
            {marginBottom: activeTab !== 'chat' ? 16 : 0},
          ]}>
          <TabContent
            activeTab={activeTab}
            currentNote={currentNote}
            messages={messages}
            isChatLoading={isChatLoading}
            setMessages={setMessages}
            setIsChatLoading={setIsChatLoading}
            setShowFeedbackModal={setShowFeedbackModal}
            setShowReviewModal={setShowReviewModal}
            setShowAddToFolderAlert={() => {}}
            isSampleNote={isSampleNote}
            onReSummarize={handleReSummarize}
            notesLanguage={notesLanguage}
            customVocabulary={customVocabulary}
            defaultMeetingDescription={defaultMeetingDescription}
            setShowReSummarizeModal={setShowReSummarizeModal}
            isReSummarizing={isReSummarizing}
          />
        </View>

        {currentNote.audio_url && activeTab !== 'chat' ? (
          <AudioPlayer
            audioUrl={currentNote?.audio_url}
            duration={duration}
            currentPosition={currentPosition}
            isPlaying={isPlaying}
            audioRecorderPlayer={audioRecorderPlayer}
            onPlayPause={handlePlayRecording}
            onSeek={handleSeek}
            messageAlert={messageAlert}
            messageAlertVisible={messageAlertVisible}
            setMessageAlertVisible={setMessageAlertVisible}
          />
        ) : (
          <View style={styles.placeholderContainer} />
        )}

        <ShareNoteModal
          isVisible={isModalVisible}
          onClose={closeShareModal}
          options={currentOptions}
          isGeneratingPDF={isGeneratingPDF}
          isShareAudioLoading={isShareAudioLoading}
          isDownloadAudioLoading={isDownloadAudioLoading}
          isShareTranscriptLoading={isShareTranscriptLoading}
          onGeneratePDF={generatePDF}
          onShareAsText={shareAsText}
          onShareAudio={shareAudio}
          onDownloadAudio={downloadAudio}
          onShareTranscript={shareTranscript}
          onShareURL={() => shareURL()}
        />

        <CollectionManager
          isVisible={showCollectionModal}
          onClose={closeCollectionModal}
          noteId={currentNote?.id || ''}
          onCollectionChange={handleCollectionChange}
          onCollectionUpdate={() => {
            // Refetch the current note to get updated folder information
            if (currentNote?.id) {
              fetchNoteFolders();
            }
          }}
          showCreateFolder
          isSampleNote={isSampleNote}
        />

        <Modal
          isVisible={showMenu}
          onBackdropPress={() => {
            setShowMenu(false);
            setIsEditingTitle(false);
            setNewTitle('');
          }}
          style={styles.menuModal}
          backdropOpacity={0.3}
          avoidKeyboard={true}>
          <View style={styles.menuContainer}>
            {isEditingTitle ? (
              <View style={styles.editTitleContainer}>
                <Text style={styles.editTitleLabel}>{t('edit_title')}</Text>
                <TextInput
                  style={styles.editTitleInput}
                  value={newTitle}
                  onChangeText={setNewTitle}
                  placeholder={t('enter_new_title')}
                  autoFocus={true}
                  returnKeyType="done"
                  onSubmitEditing={handleUpdateTitle}
                />
                <View style={styles.editTitleButtons}>
                  <TouchableOpacity
                    style={[styles.editTitleButton, styles.cancelButton]}
                    onPress={() => {
                      setIsEditingTitle(false);
                      setNewTitle('');
                    }}>
                    <Text style={styles.cancelButtonText}>{t('cancel')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.editTitleButton, styles.saveButton]}
                    onPress={handleUpdateTitle}>
                    <Text style={styles.saveButtonText}>{t('save')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <>
                <TouchableOpacity
                  style={[
                    styles.menuItem,
                    {justifyContent: 'space-between', marginBottom: -15},
                  ]}
                  onPress={() => {
                    setIsEditingTitle(true);
                    setNewTitle(currentNote?.title || '');
                  }}>
                  <View style={styles.menuItem}>
                    <Icon
                      name="link"
                      size={20}
                      color="#051D2B"
                      style={styles.menuIcon}
                    />
                    <Text style={[styles.menuText, styles.editText]}>
                      Public Note
                    </Text>
                  </View>
                  {isPublicNoteLoading ? (
                    <ActivityIndicator
                      size="small"
                      color={theme.colors.primary}
                    />
                  ) : (
                    <Switch
                      style={{transform: [{scaleX: 0.7}, {scaleY: 0.7}]}}
                      value={currentNote.public_note}
                      onValueChange={handleTogglePublicNote}
                    />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => {
                    setIsEditingTitle(true);
                    setNewTitle(currentNote?.title || '');
                  }}>
                  <Icon
                    name="edit"
                    size={20}
                    color="#051D2B"
                    style={styles.menuIcon}
                  />
                  <Text style={[styles.menuText, styles.editText]}>
                    {t('edit_title')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => {
                    setShowMenu(false);
                    handleReSummarize();
                  }}>
                  <Icon
                    name="undo"
                    size={20}
                    color="#051D2B"
                    style={styles.menuIcon}
                  />
                  <Text style={[styles.menuText, styles.editText]}>
                    Re-summarize with current settings
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => {
                    setShowMenu(false);
                    Alert.alert(
                      'Clear Chat History',
                      'Are you sure you want to clear the chat history? This action cannot be undone.',
                      [
                        {
                          text: 'Cancel',
                          style: 'cancel',
                        },
                        {
                          text: 'Clear',
                          style: 'destructive',
                          onPress: () => handleClearChatHistory(),
                        },
                      ],
                    );
                  }}>
                  <Icon
                    name="refresh"
                    size={20}
                    color="#FF3B30"
                    style={styles.menuIcon}
                  />
                  <Text style={[styles.menuText, styles.deleteText]}>
                    Clear Chat History
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => {
                    setShowMenu(false);
                    handleDelete();
                  }}>
                  <Icon
                    name="trash"
                    size={20}
                    color="#FF3B30"
                    style={styles.menuIcon}
                  />
                  <Text style={[styles.menuText, styles.deleteText]}>
                    {t('delete_note')}
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </Modal>

        <Modal
          isVisible={showFeedbackModal}
          onBackdropPress={() => {
            setShowFeedbackModal(false);
            setFeedbackText('');
          }}
          style={styles.feedbackModal}
          backdropOpacity={0.3}
          avoidKeyboard={true}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{flex: 1}}>
            <TouchableOpacity
              onPress={() => {
                setShowFeedbackModal(false);
                setFeedbackText('');
              }}
              style={styles.modalOverlay}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <View style={styles.swipeToCloseButton} />
                  <Text style={styles.modalTitle}>What went wrong?</Text>
                </View>
                <View style={styles.modalBody}>
                  <Text style={styles.modalLabel}>
                    Tell us what we can improve...
                  </Text>
                  <TextInput
                    style={styles.feedbackInput}
                    value={feedbackText}
                    onChangeText={setFeedbackText}
                    placeholder="Enter your feedback here..."
                    multiline={true}
                    numberOfLines={5}
                    textAlignVertical="top"
                  />
                  <TouchableOpacity
                    style={[
                      styles.saveChangesButton,
                      isLoadingFeedback && styles.saveChangesButtonDisabled,
                    ]}
                    onPress={handleSubmitFeedback}
                    disabled={isLoadingFeedback}>
                    {isLoadingFeedback ? (
                      <ActivityIndicator color="#FFFFFF" size="small" />
                    ) : (
                      <Text style={styles.saveChangesText}>
                        Submit Feedback
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableOpacity>
          </KeyboardAvoidingView>
        </Modal>

        {/* Review Modal */}
        <Modal
          isVisible={showReviewModal}
          onBackdropPress={async () => {
            setShowReviewModal(false);
          }}
          style={styles.feedbackModal}
          backdropOpacity={0.3}
          avoidKeyboard={true}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.swipeToCloseButton} />
              <Image
                source={require('../assets/Logo/Logo.png')}
                style={styles.reviewLogo}
              />
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.modalTitle}>
                Are you enjoying the app so far?
              </Text>
              <View style={styles.reviewButtons}>
                <TouchableOpacity
                  style={[styles.reviewButton, styles.noButton]}
                  onPress={async () => {
                    setShowReviewModal(false);
                  }}>
                  <Text style={styles.reviewButtonText}>No</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.reviewButton, styles.yesButton]}
                  onPress={async () => {
                    setShowReviewModal(false);
                    openAppStoreReview();
                  }}>
                  <Text style={[styles.reviewButtonText, styles.yesButtonText]}>
                    Yes
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Re-summarize Confirmation Modal */}
        <Modal
          isVisible={showReSummarizeModal}
          onBackdropPress={() => {
            setShowReSummarizeModal(false);
          }}
          style={styles.feedbackModal}
          backdropOpacity={0.3}
          avoidKeyboard={true}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.swipeToCloseButton} />
              <MaterialIcon
                name="refresh"
                size={48}
                color={theme.colors.primary}
                style={styles.reSummarizeModalIcon}
              />
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.modalTitle}>
                Re-summarize with current settings?
              </Text>
              <Text style={styles.reSummarizeModalMessage}>
                Re-summarizing your note is a great way to apply your updated
                settings. You may have changed language preferences, custom
                vocabulary, or meeting descriptions since this note was
                originally created.
              </Text>
              <View style={styles.reviewButtons}>
                <TouchableOpacity
                  style={[styles.reviewButton, styles.noButton]}
                  onPress={() => {
                    setShowReSummarizeModal(false);
                  }}>
                  <Text style={styles.reviewButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.reviewButton,
                    styles.yesButton,
                    isReSummarizing && styles.reviewButtonDisabled,
                  ]}
                  onPress={handleReSummarize}
                  disabled={isReSummarizing}>
                  {isReSummarizing ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text
                      style={[styles.reviewButtonText, styles.yesButtonText]}>
                      Re-summarize
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  feedbackModal: {
    justifyContent: 'flex-end',
    margin: 0,
    backgroundColor: 'transparent',
  },

  checkIcons: {
    width: 15,
    height: 15,
  },
  folderModalHeaderTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  folderModalTitleIcon: {
    width: 16,
    height: 20,
    tintColor: theme.colors.primary,
  },
  mainHeaderContainer: {
    backgroundColor: '#fff',
    marginBottom: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  editText: {
    color: '#051D2B',
  },
  container: {
    flex: 1,
  },
  bookmarkContainer: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 17, 2, 0.16)',
    width: 35,
    height: 35,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderContainer: {
    height: 30,
  },
  noteTitleContainer: {
    width: '100%',
  },
  deleteButton: {
    padding: 5,
  },
  bookmarkIcon: {
    width: 14,
    height: 15.5,
  },
  dotsIcon: {
    width: 3.27,
    height: 19.82,
  },
  noteHeaderContainer: {},
  noteHeader: {
    marginLeft: 20,
    marginRight: 20,
    paddingTop: 30,
    paddingBottom: 10,
    marginBottom: 10,
  },
  noteTitle: {
    fontSize: 20,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#051D2B',
    marginBottom: 8,
    width: '100%',
  },
  noteDate: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#21263690',
  },
  noteDateInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
    padding: 5,
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: '#FFF',
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  activeTabButton: {
    backgroundColor: theme.colors.primary,
  },
  tabButtonText: {
    fontSize: 14,
    fontFamily: FONTS.INTER.MEDIUM,
    color: '#7E818080',
    fontWeight: '500',
  },
  activeTabButtonText: {
    color: '#FFF',
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontWeight: '600',
    fontSize: 14,
  },
  contentContainerFixed: {
    flex: 1,
    marginHorizontal: 20,
    borderRadius: 12,
    paddingHorizontal: 10,
    shadowOffset: {
      width: 0,
      height: 1,
    },
    // shadowOpacity: 0.1,
    // shadowRadius: 2,
    // elevation: 2,
  },
  scrollView: {
    flex: 1,
  },
  noteDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  deleteIcon: {
    width: 24,
    height: 24,
  },
  clockIcon: {
    width: 20,
    height: 20,
    tintColor: '#7E8180',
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
    borderWidth: 1,
    borderColor: '#EAECF0',
  },
  shareIcon: {
    width: 24,
    height: 24,
    tintColor: theme.icon.dark,
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 20,
  },
  modalHeader: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    textAlign: 'center',
  },
  closeButton: {
    padding: 4,
  },
  modalBody: {
    padding: 16,
  },
  modalLabel: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#1C1C1C',
    marginBottom: 10,
    marginTop: 10,
  },
  modalInput: {
    height: 50,
    borderWidth: 1,
    borderColor: '#DCDFE4',
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    marginBottom: 20,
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
  activityContainer: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuModal: {
    justifyContent: 'flex-end',
    margin: 0,
  },

  menuContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 20,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
  },
  menuIcon: {
    marginRight: 12,
  },
  menuText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  deleteText: {
    color: '#FF3B30',
  },
  minu5Margin: {
    marginRight: -5,
    paddingHorizontal: 15,
  },
  chatContainer: {
    flex: 1,
  },
  editTitleContainer: {
    padding: 16,
    paddingBottom: 8,
  },
  editTitleLabel: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#051D2B',
    marginBottom: 8,
  },
  editTitleInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    marginBottom: 12,
  },
  editTitleButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  editTitleButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  cancelButton: {
    backgroundColor: '#F5F6F8',
  },
  saveButton: {
    backgroundColor: theme.colors.primary,
  },
  cancelButtonText: {
    color: '#051D2B',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  feedbackContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: 20,
    backgroundColor: '#F5F6F8',
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  feedbackPrompt: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#212636',
  },
  feedbackButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  feedbackButton: {
    borderWidth: 2,
    borderColor: '#E0E0E0',
    borderRadius: 14,
    padding: 8,
  },
  feedbackButtonDisabled: {
    opacity: 0.7,
  },
  swipeToCloseButton: {
    backgroundColor: '#051D2B',
    width: 73,
    height: 3,
    borderRadius: 1000,
    marginTop: 10,
    marginBottom: 20,
  },
  feedbackInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    marginBottom: 12,
  },
  saveChangesButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 1000,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 20,
    borderColor: 'rgba(0, 0, 0, 0.16)',
    borderWidth: 1,
  },
  saveChangesButtonDisabled: {
    backgroundColor: '#ccc',
  },
  saveChangesText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  reviewLogo: {
    width: 60,
    height: 61,
    marginBottom: 20,
  },
  reviewButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    gap: 12,
  },
  reviewButton: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 1000,
    alignItems: 'center',
    borderWidth: 1,
  },
  noButton: {
    backgroundColor: '#F5F6F8',
    borderColor: '#E0E0E0',
  },
  yesButton: {
    backgroundColor: theme.colors.primary,
    borderColor: 'rgba(0, 0, 0, 0.16)',
  },
  reviewButtonText: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#051D2B',
  },
  yesButtonText: {
    color: '#FFFFFF',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  errorContent: {
    backgroundColor: '#fff',
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  errorIcon: {
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 18,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#FF3B30',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#666',
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 1000,
    paddingVertical: 15,
    paddingHorizontal: 24,
    minWidth: 120,
    alignItems: 'center',
  },
  retryButtonDisabled: {
    backgroundColor: '#ccc',
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
  },
  buttonsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  urlContainer: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 17, 2, 0.16)',
    width: 35,
    height: 35,
    justifyContent: 'center',
    alignItems: 'center',
  },
  urlIcon: {
    width: 16,
    height: 16,
  },
  reSummarizeContainer: {
    marginTop: 16,
    marginBottom: 10,
  },
  reSummarizeButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 1000,
    paddingVertical: 12,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.16)',
  },
  reSummarizeButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.MEDIUM,
    marginLeft: 8,
  },
  reSummarizeModalIcon: {
    marginBottom: 16,
  },
  reSummarizeModalMessage: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#666',
    marginBottom: 24,
    textAlign: 'center',
    lineHeight: 22,
  },
  reviewButtonDisabled: {
    opacity: 0.7,
  },
  summaryContainer: {
    flex: 1,
    position: 'relative',
  },
  summaryLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  summaryLoadingContainer: {
    backgroundColor: '#fff',
    padding: 24,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  summaryLoadingText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#333',
    marginTop: 12,
    textAlign: 'center',
  },
});

const markdownStyles = {
  heading1: {
    fontSize: 24,
    fontWeight: '700' as const,
    color: '#000',
    marginBottom: 10,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  heading2: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: '#222',
    marginBottom: 8,
    marginTop: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  heading3: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: '#444',
    marginTop: 14,
    marginBottom: 6,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  heading4: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#222',
    marginTop: 10,
    marginBottom: 10,
    fontFamily: FONTS.MANROPE.REGULAR,
    marginLeft: 15,
  },
  paragraph: {
    fontSize: 16,
    lineHeight: 24,
    color: '#333',
    marginBottom: 8,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  strong: {
    fontWeight: '700' as const,
    color: '#000',
  },
  bullet_list: {
    marginLeft: 10,
  },
  list_item: {
    fontSize: 16,
    lineHeight: 24,
    color: '#333',
    marginBottom: 4,
  },
};
