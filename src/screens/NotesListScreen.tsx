/* eslint-disable react-hooks/exhaustive-deps */
import React, {useEffect, useState, useMemo, useCallback} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TextInput,
  Image,
  Modal,
  KeyboardAvoidingView,
  Keyboard,
  TouchableWithoutFeedback,
} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {useSelector, useDispatch} from 'react-redux';
import {theme} from '../constants/THEME';
import {RootState} from '../store';
import {Note, setNotes, setTotalNotes} from '../store/slices/notesSlice';
import {removeLocalNote} from '../store/slices/localNotesSlice';
import {checkAuthStatus, supabase} from '../lib/supabase';
import moment from 'moment';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {usePostHog} from 'posthog-react-native';
import {FONTS} from '../constants/fonts';
import ProfileIcon from '../assets/Icons/Person.png';
import SearchIcon from '../assets/Icons/Search.png';
import NoRecordings from '../assets/Placeholders/NoRecordings.png';
import Screen from '../components/Screen';
import SwipeableNoteCard from '../components/NoteCard';
import {useShareNote} from '../hooks/useShareNote';
import ShareNoteModal from '../components/ShareNoteModal';
import {useSubscription} from '../hooks/useSubscription';
import Superwall from '@superwall/react-native-superwall';
import * as Sentry from '@sentry/react-native';
import {checkNoteCount, incrementNoteCount} from '../lib/notes.counthelper';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import RNFS from 'react-native-fs';
import {decode} from 'base64-arraybuffer';
import {generateSummary} from '../utils/generateGeminiSummary';
import {transcribeText} from '../utils/transcriptionGenerator';
import {addNote} from '../store/slices/notesSlice';
import messaging from '@react-native-firebase/messaging';
import {CustomerIO} from 'customerio-reactnative';
import {setFolders} from '../store/slices/foldersSlice';
import SwipeableFolderCard from '../components/SwipeableFolderCard';
import {useTranslation} from 'react-i18next';
import StartRecordingButtons from '../components/StartRecordingButtons';
import LogoHeader from '../components/Header/LogoHeader';
import SortIcon from '../assets/Icons/Sort.png';
import FloatingActionButtons from '../components/FloatingActionButtons';

type SortOption = 'newest' | 'oldest' | 'az' | 'za';

const EmptyStateComponent = ({
  activeView,
  localNotes,
  totalRecordingsCreated,
  searchQuery,
}: {
  activeView: 'all' | 'folders';
  localNotes: Note[];
  totalRecordingsCreated: number;
  searchQuery: string;
}) => {
  const {t} = useTranslation();
  if (localNotes.length > 0) {
    return null;
  }

  // If user is searching, show search-specific empty state
  if (searchQuery.length > 0) {
    return (
      <View style={styles.emptyState}>
        <Icon name="magnify" size={101} color="#212636" />
        <Text style={styles.emptyStateTitle}>No results found</Text>
        <Text style={styles.emptyStateText}>Try a different search term</Text>
      </View>
    );
  }

  return (
    <View style={styles.emptyState}>
      {activeView === 'all' ? (
        <Image source={NoRecordings} style={styles.noRecordingIcon} />
      ) : (
        <Icon name="bookmark" size={101} color="#212636" />
      )}
      <Text style={styles.emptyStateTitle}>
        {activeView === 'all'
          ? t('no_recordings_yet')
          : t('create_collections_to_organize_your_recordings')}
      </Text>
      {activeView === 'all' && (
        <Text style={styles.emptyStateText}>
          {t('tap_to_record_description')}
        </Text>
      )}
      {activeView === 'all' && (
        <StartRecordingButtons
          totalRecordingsCreated={totalRecordingsCreated}
        />
      )}
    </View>
  );
};

export default function NotesListScreen() {
  const navigation = useNavigation();
  const notes = useSelector((state: RootState) => state.notes.notes);
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const {isSubscribed, refresh: refreshSubscription} = useSubscription();
  const posthog = usePostHog();
  const [loadingRecording, setLoadingRecording] = useState(false);
  const {
    isModalVisible,
    isGeneratingPDF,
    isShareAudioLoading,
    isDownloadAudioLoading,
    currentOptions,
    openShareModal,
    closeShareModal,
    generatePDF,
    shareAsText,
    shareAudio,
    downloadAudio,
    shareURL,
  } = useShareNote();
  const [totalRecordingsCreated, setTotalRecordingsCreated] = useState(0);
  const {trackEvent} = useMarketingServiceHooks();
  const localNotes = useSelector((state: RootState) => state.localNotes.notes);
  const [resyncingNoteId, setResyncingNoteId] = useState<string | null>(null);
  const notesLanguage = useSelector(
    (state: RootState) => state.settings.notesLanguage,
  );
  const [activeView, setActiveView] = useState<'all' | 'folders'>('all');
  const folders = useSelector((state: RootState) => state.folders.folders);
  const [isSortModalVisible, setIsSortModalVisible] = useState(false);
  const [sortOption, setSortOption] = useState<SortOption>('newest');
  const {t} = useTranslation();

  const fetchFolders = useCallback(async () => {
    try {
      // Fetch folders and note counts
      const {data, error} = await supabase
        .from('folders')
        .select('*, folder_notes(count)')
        .eq('user_id', user?.id)
        .order('created_at', {ascending: false});

      if (error) {
        throw error;
      }
      if (data) {
        // Map note count to each folder
        const foldersWithCount = data.map(folder => ({
          ...folder,
          noteCount: folder.folder_notes[0]?.count || 0,
        }));
        dispatch(setFolders(foldersWithCount));
      }
    } catch (error) {
      console.error('Error fetching folders:', error);
    }
  }, [user, dispatch]);

  useEffect(() => {
    fetchFolders();
  }, [fetchFolders]);

  const checkForPushNotifications = async () => {
    var options = {ios: {sound: true, badge: true}};
    CustomerIO.pushMessaging
      .showPromptForPushNotifications(options)
      .then(async status => {
        switch (status) {
          case 'GRANTED':
            const fcmToken = await messaging().getToken();
            CustomerIO.registerDeviceToken(fcmToken);
            CustomerIO.setProfileAttributes({
              isPushEnabled: true,
            });
            posthog.identify(user?.id, {
              isPushEnabled: true,
            });
            break;
          case 'DENIED':
            CustomerIO.setProfileAttributes({
              isPushEnabled: false,
            });
            posthog.identify(user?.id, {
              isPushEnabled: false,
            });
            break;
          case 'NOTDETERMINED':
            CustomerIO.setProfileAttributes({
              isPushEnabled: false,
            });
            posthog.identify(user?.id, {
              isPushEnabled: false,
            });
            break;
        }
      })
      .catch(error => {
        // Failed to show push permission prompt
        console.log(error);
      });
  };

  useEffect(() => {
    messaging().setBackgroundMessageHandler(async remoteMessage => {
      console.log('Background message received:', remoteMessage);
      // Handle background notifications here
    });
    const unsubscribe = checkForPushNotifications();
    return () => {
      if (unsubscribe) {
        unsubscribe.then((fn: any) => fn && fn());
      }
    };
  }, []);

  const deleteNote = async (noteId: string) => {
    Alert.alert(t('delete_note'), t('delete_note_description'), [
      {
        text: 'Cancel',
        style: 'cancel',
      },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            // Track deletion attempt
            Sentry.addBreadcrumb({
              category: 'notes',
              message: 'Note deletion initiated',
              level: 'info',
              data: {noteId},
            });

            const updatedNotes = notes.filter(note => note.id !== noteId);
            dispatch(setNotes(updatedNotes));

            const {error: noteError} = await supabase
              .from('notes')
              .delete()
              .eq('id', noteId);

            if (noteError) {
              throw noteError;
            }

            const {error: storageError} = await supabase.storage
              .from('recordings')
              .remove([`${noteId}.m4a`]);

            if (storageError) {
              throw storageError;
            }

            // Track successful deletion
            Sentry.addBreadcrumb({
              category: 'notes',
              message: 'Note deleted successfully',
              level: 'info',
              data: {noteId},
            });
          } catch (error) {
            console.error('Error deleting note:', error);
            Sentry.captureException(error, {
              tags: {
                component: 'notes-list',
                action: 'delete-note',
              },
              extra: {
                noteId,
              },
            });
            // await fetchNotes();
          }
        },
      },
    ]);
  };

  const renderItem = ({
    item,
    isLocalNote = false,
  }: {
    item: Note | any;
    isLocalNote?: boolean;
  }) => {
    if (isLocalNote) {
      return (
        <SwipeableNoteCard
          title={item.title ? item?.title : 'Unsynced Note'}
          date={
            item.created_at
              ? moment(item.created_at).format('Do MMM, YYYY')
              : '-'
          }
          isLocalNote={true}
          transcript={item.text ? item.text.substring(0, 50) + '...' : '-'}
          folderName={null} // Local notes don't have folders
          onPress={() => {
            handleResyncNote(item);
          }}
          onShare={() => {}} // Empty function as we don't need share for local notes
          onDelete={() => deleteLocalNote(item.id)}
          isLoading={resyncingNoteId === item.id}
        />
      );
    }

    // This is a note, not a folder!
    return (
      <SwipeableNoteCard
        title={item?.title || 'Untitled Note'}
        date={
          item.created_at ? moment(item.created_at).format('Do MMM, YYYY') : '-'
        }
        folderName={item?.folder_name}
        // @ts-ignore
        onPress={() => navigation.navigate('NoteView', {noteId: item.id})}
        onShare={() => {
          console.log(item);
          openShareModal({
            id: item.id,
            summary: item.summary,
            audioUrl: item.audio_url,
            title: item.title,
          });
        }}
        onDelete={() => deleteNote(item.id)}
      />
    );
  };

  const fetchNotes = async () => {
    try {
      setIsLoading(true);
      const session = await checkAuthStatus();

      // Fetch notes with folder information
      const {data, error} = await supabase
        .from('notes')
        .select(
          `
          *,
          folder_notes(
            folder_id,
            folders(
              id,
              name
            )
          )
        `,
        )
        .eq('user_id', session?.user.id)
        .order('created_at', {ascending: false});

      if (error) {
        throw error;
      }

      if (data) {
        // Process the data to extract folder names
        const notesWithFolders = data.map(note => {
          const folderInfo = note.folder_notes?.[0]?.folders;
          return {
            ...note,
            folder_name: folderInfo?.name || null,
            folder_notes: undefined, // Remove the nested data
          };
        });

        dispatch(setNotes(notesWithFolders));
        setIsLoading(false);
      }
    } catch (error) {
      console.error('Error fetching notes:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'notes-list',
          action: 'fetch-notes',
        },
        extra: {
          userId: user?.id,
        },
      });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTotalRecordingsCount = async () => {
    try {
      if (!user?.id) {
        return;
      }
      setLoadingRecording(true);
      Sentry.addBreadcrumb({
        category: 'user',
        message: 'Fetching total recordings count',
        level: 'info',
        data: {userId: user?.id},
      });
      const totalCount = await checkNoteCount(user?.id);
      dispatch(setTotalNotes(totalCount));
      refreshSubscription();
      if (totalCount) {
        setTotalRecordingsCreated(totalCount || 0);
      }
      setLoadingRecording(false);
    } catch (error) {
      console.error('Error fetching total recordings count:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'notes-list',
          action: 'fetch-total-recordings-count',
        },
        extra: {
          userId: user?.id,
        },
      });
      setLoadingRecording(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchTotalRecordingsCount();
      fetchNotes();
    }, []),
  );

  useEffect(() => {
    fetchTotalRecordingsCount();
    fetchNotes();
  }, [user]);

  // Add this new useEffect to handle automatic paywall popup
  useEffect(() => {
    if (user?.id) {
      const showPaywallIfNeeded = async () => {
        try {
          if (!isSubscribed) {
            trackEvent('subscription_viewed', {
              user_id: user?.id,
            });
            await Superwall.shared.register({
              placement: 'RecordNote',
            });
          }
        } catch (error) {
          console.error('Error showing paywall:', error);
          Sentry.captureException(error, {
            tags: {
              component: 'notes-list',
              action: 'auto-show-paywall',
            },
          });
        }
      };

      showPaywallIfNeeded();
    }
  }, [isSubscribed, totalRecordingsCreated, user?.id]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchTotalRecordingsCount();
    fetchNotes().finally(() => setRefreshing(false));
  }, [fetchNotes]);

  const filteredNotes = useMemo(() => {
    if (!searchQuery.trim()) {
      return notes;
    }
    const query = searchQuery.toLowerCase();
    console.log('🚀 ~ filteredNotes ~ query:', query);
    return notes.filter(
      note =>
        note.title.toLowerCase().includes(query) ||
        note.text.toLowerCase().includes(query),
    );
  }, [notes, searchQuery]);

  console.log('🚀 ~ filteredNotes ~ filteredNotes:', filteredNotes);

  const getSortedNotes = useCallback(() => {
    const notesToSort = [...filteredNotes];

    switch (sortOption) {
      case 'newest':
        return notesToSort.sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );
      case 'oldest':
        return notesToSort.sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
        );
      case 'az':
        return notesToSort.sort((a, b) => a.title.localeCompare(b.title));
      case 'za':
        return notesToSort.sort((a, b) => b.title.localeCompare(a.title));
      default:
        return notesToSort;
    }
  }, [filteredNotes, sortOption]);

  const handleResyncNote = async (localNote: any) => {
    try {
      setResyncingNoteId(localNote.id);

      // Track resync attempt
      Sentry.addBreadcrumb({
        category: 'notes',
        message: 'Note resync initiated',
        level: 'info',
        data: {noteId: localNote.id},
      });

      posthog.capture('note_resync_attempt', {
        note_id: localNote.id,
      });

      // Check if user is authenticated
      const session = await checkAuthStatus();
      if (!session) {
        throw new Error('Authentication required');
      }

      // Check if audio file exists
      const audioExists = await RNFS.exists(localNote.audio_path);
      if (!audioExists) {
        throw new Error('Audio file not found');
      }

      // Upload the audio file
      const audioData = await RNFS.readFile(localNote.audio_path, 'base64');
      const fileName = `${user?.id}/${localNote.id}.m4a`;

      const {error: storageError} = await supabase.storage
        .from('audio-recordings')
        .upload(fileName, decode(audioData), {
          contentType: 'audio/m4a',
          cacheControl: '3600',
          upsert: false,
        });

      if (storageError) {
        throw storageError;
      }

      // Get the public URL
      const {data: publicURL} = supabase.storage
        .from('audio-recordings')
        .getPublicUrl(fileName);

      const audioPublicUrl = publicURL.publicUrl;

      // If we don't have a transcript or summary, generate them
      let finalTranscript = localNote.transcript || [];
      let summary = localNote.summary || '';
      let title = localNote.title || 'Untitled Note';

      if (!localNote.transcript || localNote.transcript.length === 0) {
        try {
          const transcription = await transcribeText(audioPublicUrl);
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

            const transcriptText = finalTranscript
              .map((u: any) => `Speaker ${u.speaker}: ${u.text}`)
              .join('\n\n');

            if (!localNote.summary) {
              try {
                const summaryResult = await generateSummary(
                  transcriptText,
                  notesLanguage,
                );
                summary = summaryResult?.markdown || '';
                title =
                  summaryResult?.heading || localNote.title || 'Untitled Note';
              } catch (summaryError) {
                console.error('Error generating summary:', summaryError);
                // Continue with empty summary
              }
            }
          }
        } catch (transcriptionError) {
          console.error('Error generating transcription:', transcriptionError);
          // Continue with empty transcript
        }
      }

      // Save to database
      const {data: noteData, error: dbError} = await supabase
        .from('notes')
        .insert({
          user_id: session?.user.id,
          title: title,
          text: localNote.text || '', // Ensure it's not undefined
          summary: summary,
          audio_url: audioPublicUrl,
          duration: localNote.duration || 0,
          transcript: finalTranscript,
        })
        .select()
        .single();

      if (dbError) {
        throw dbError;
      }

      // Increment note count if needed
      await incrementNoteCount(session?.user.id);

      // Add to Redux store
      dispatch(
        addNote({
          id: noteData.id,
          title: noteData.title,
          text: noteData.text,
          audio_url: audioPublicUrl,
          created_at: noteData.created_at,
          duration: noteData.duration,
          summary: noteData.summary,
          transcript: finalTranscript,
          folder_name: undefined, // New notes don't have folders initially
        }),
      );

      // Remove from local notes
      dispatch(removeLocalNote(localNote.id));

      // Track successful resync
      posthog.capture('note_resync_success', {
        note_id: localNote.id,
        new_note_id: noteData.id,
      });

      Alert.alert(
        'Success',
        'Your note has been successfully synced to the cloud.',
        [{text: 'OK'}],
      );

      // Refresh notes list
      fetchNotes();
      fetchTotalRecordingsCount();
    } catch (error: any) {
      console.error('Error resyncing note:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'notes-list',
          action: 'resync-note',
        },
        extra: {
          noteId: localNote.id,
        },
      });

      posthog.capture('note_resync_failed', {
        note_id: localNote.id,
        error: error?.message,
      });

      Alert.alert(
        'Connection is Unstable',
        "Don't worry your recording is saved.  We will try and sync it again later.",
        [{text: 'OK'}],
      );
    } finally {
      setResyncingNoteId(null);
    }
  };

  const deleteLocalNote = (noteId: string) => {
    Alert.alert(
      'Delete Local Note',
      'Are you sure you want to delete this unsynced note? This action cannot be undone.',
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
              // Get the note to access its audio path
              const noteToDelete = localNotes.find(note => note.id === noteId);

              if (noteToDelete && noteToDelete.audio_path) {
                // Delete the audio file if it exists
                const audioExists = await RNFS.exists(noteToDelete.audio_path);
                if (audioExists) {
                  await RNFS.unlink(noteToDelete.audio_path);
                }
              }

              // Remove from Redux store
              dispatch(removeLocalNote(noteId));

              posthog.capture('local_note_deleted', {
                note_id: noteId,
              });
            } catch (error) {
              console.error('Error deleting local note:', error);
              Sentry.captureException(error, {
                tags: {
                  component: 'notes-list',
                  action: 'delete-local-note',
                },
                extra: {
                  noteId,
                },
              });
              Alert.alert(
                'Error',
                'Failed to delete the note. Please try again.',
              );
            }
          },
        },
      ],
    );
  };

  const hasAnyNotes = useMemo(() => {
    return filteredNotes.length > 0 || localNotes.length > 0;
  }, [filteredNotes.length, localNotes.length]);

  // Add a new condition to show UI when searching
  const shouldShowSearchUI = useMemo(() => {
    return hasAnyNotes || searchQuery.length > 0;
  }, [hasAnyNotes, searchQuery.length]);

  const handleDeleteFolder = async (folderId: string) => {
    Alert.alert(t('delete_collection'), t('delete_collection_description'), [
      {text: t('cancel'), style: 'cancel'},
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          await supabase.from('folders').delete().eq('id', folderId);
          fetchFolders();
        },
      },
    ]);
  };

  const SortModal = () => (
    <Modal
      visible={isSortModalVisible}
      transparent
      animationType="fade"
      onRequestClose={() => setIsSortModalVisible(false)}>
      <TouchableOpacity
        style={styles.modalOverlay}
        activeOpacity={1}
        onPress={() => setIsSortModalVisible(false)}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>{t('sort_by')}</Text>
          {[
            {label: t('newest_to_oldest'), value: 'newest'},
            {label: t('oldest_to_newest'), value: 'oldest'},
            {label: t('a_to_z'), value: 'az'},
            {label: t('z_to_a'), value: 'za'},
          ].map(option => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.sortOption,
                sortOption === option.value && styles.activeSortOption,
              ]}
              onPress={() => {
                setSortOption(option.value as SortOption);
                setIsSortModalVisible(false);
              }}>
              <Text
                style={[
                  styles.sortOptionText,
                  sortOption === option.value && styles.activeSortOptionText,
                ]}>
                {option.label}
              </Text>
              {sortOption === option.value && (
                <Icon name="check" size={20} color={theme.colors.primary} />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </TouchableOpacity>
    </Modal>
  );

  // Enhanced keyboard dismiss handler
  const dismissKeyboard = useCallback(() => {
    console.log('Dismissing keyboard');
    Keyboard.dismiss();
  }, []);

  // Test if any events are firing
  const testEvent = useCallback(
    (eventName: string) => {
      console.log(`${eventName} fired!`);
      dismissKeyboard();
    },
    [dismissKeyboard],
  );

  // Add keyboard listeners for debugging
  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      'keyboardDidShow',
      () => {
        console.log('Keyboard showed');
      },
    );
    const keyboardDidHideListener = Keyboard.addListener(
      'keyboardDidHide',
      () => {
        console.log('Keyboard hid');
      },
    );

    return () => {
      keyboardDidShowListener?.remove();
      keyboardDidHideListener?.remove();
    };
  }, []);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}>
      <TouchableWithoutFeedback onPress={dismissKeyboard}>
        <Screen style={styles.container}>
          <View style={shouldShowSearchUI ? styles.headerContainer : {}}>
            <View style={styles.header}>
              {isSubscribed || loadingRecording ? (
                <LogoHeader />
              ) : (
                <TouchableOpacity
                  style={styles.recordingBadge}
                  onPress={async () => {
                    try {
                      trackEvent('subscription_viewed', {
                        user_id: user?.id,
                      });
                      await Superwall.shared.register({
                        placement: 'RecordNote',
                      });
                    } catch (error) {
                      console.error('Error opening paywall:', error);
                      Sentry.captureException(error, {
                        tags: {
                          component: 'notes-list',
                          action: 'open-paywall-from-badge',
                        },
                      });
                    }
                  }}>
                  {totalRecordingsCreated >= 3 ? (
                    <Text style={styles.badgeText}>
                      {t('upgrade_to_pro')}{' '}
                      <Icon name="crown" size={16} color="#FFFFFF" />
                    </Text>
                  ) : (
                    <Text style={styles.badgeText}>
                      {`${3 - totalRecordingsCreated} ${t('remaining')}`}
                    </Text>
                  )}
                </TouchableOpacity>
              )}
              <View style={styles.headerRight}>
                <TouchableOpacity
                  style={styles.settingsIconContainer}
                  onPress={() => navigation.navigate('Settings' as never)}>
                  <Image source={ProfileIcon} style={styles.settingsIcon} />
                </TouchableOpacity>
              </View>
            </View>

            {shouldShowSearchUI && (
              <View style={styles.topContainer}>
                <View style={styles.searchWrapper}>
                  <View style={styles.searchContainer}>
                    <Image source={SearchIcon} style={styles.searchIcon} />
                    <TextInput
                      style={styles.searchInput}
                      placeholder={t('search_notes')}
                      placeholderTextColor="#7E8180"
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                      returnKeyType="search"
                      onSubmitEditing={dismissKeyboard}
                      blurOnSubmit={true}
                      autoCorrect={false}
                      autoCapitalize="none"
                    />
                    {searchQuery.length > 0 && (
                      <TouchableOpacity
                        onPress={() => {
                          setSearchQuery('');
                          dismissKeyboard();
                        }}
                        style={styles.clearButton}>
                        <Icon name="close" size={20} color="#666" />
                      </TouchableOpacity>
                    )}
                  </View>
                  <TouchableOpacity
                    style={styles.filterIconContainer}
                    onPress={() => {
                      dismissKeyboard();
                      setIsSortModalVisible(true);
                    }}>
                    <Image source={SortIcon} style={styles.sortIcon} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
          {shouldShowSearchUI && (
            <View style={styles.tabViewContainer}>
              <Text style={styles.welcomeText}>
                {activeView === 'all'
                  ? t('welcome')
                  : t('Collection - Bold Notes')}
              </Text>
              <View style={styles.viewSelector}>
                <TouchableOpacity
                  style={[
                    styles.viewOption,
                    activeView === 'all' && styles.activeView,
                  ]}
                  onPress={() => {
                    setActiveView('all');
                    dismissKeyboard();
                  }}>
                  <Text
                    style={[
                      styles.viewOptionText,
                      activeView === 'all' && styles.activeViewText,
                    ]}>
                    {t('all_notes')}
                  </Text>
                  <View
                    style={[
                      styles.countContainer,
                      activeView === 'all' && styles.activeCountContainer,
                    ]}>
                    <Text
                      style={[
                        styles.countText,
                        activeView === 'all' && styles.activeCountText,
                      ]}>
                      {filteredNotes.length}
                    </Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.viewOption,
                    activeView === 'folders' && styles.activeView,
                  ]}
                  onPress={() => {
                    setActiveView('folders');
                    dismissKeyboard();
                  }}>
                  <Text
                    style={[
                      styles.viewOptionText,
                      activeView === 'folders' && styles.activeViewText,
                    ]}>
                    {t('collections')}
                  </Text>
                  <View
                    style={[
                      styles.countContainer,
                      activeView === 'folders' && styles.activeCountContainer,
                    ]}>
                    <Text
                      style={[
                        styles.countText,
                        activeView === 'folders' && styles.activeCountText,
                      ]}>
                      {folders.length}
                    </Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
          ) : (
            <View style={{flex: 1}}>
              <FlatList
                data={
                  activeView === 'all'
                    ? ([
                        ...localNotes.map(note => ({...note, isLocal: true})),
                        ...getSortedNotes(),
                      ] as any[])
                    : folders
                }
                renderItem={({item}) =>
                  activeView === 'all' ? (
                    // @ts-ignore
                    renderItem({item, isLocalNote: item.isLocal})
                  ) : (
                    <SwipeableFolderCard
                      folder={item}
                      onPress={() => {
                        dismissKeyboard();
                        // @ts-ignore
                        navigation.navigate('FolderScreen', {
                          folderId: item.id,
                        });
                      }}
                      onDelete={handleDeleteFolder}
                    />
                  )
                }
                keyExtractor={item =>
                  activeView === 'all'
                    ? // @ts-ignore
                      item.isLocal
                      ? `local-${item.id}`
                      : item.id
                    : item.id
                }
                scrollEnabled={shouldShowSearchUI}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                onScroll={() => testEvent('onScroll')}
                onScrollBeginDrag={() => testEvent('onScrollBeginDrag')}
                onMomentumScrollBegin={() => testEvent('onMomentumScrollBegin')}
                onMomentumScrollEnd={() => testEvent('onMomentumScrollEnd')}
                onScrollEndDrag={() => testEvent('onScrollEndDrag')}
                scrollEventThrottle={16}
                showsVerticalScrollIndicator={true}
                contentContainerStyle={[
                  styles.listContainer,
                  styles.contentBottomPadding,
                ]}
                ListEmptyComponent={
                  <EmptyStateComponent
                    activeView={activeView}
                    localNotes={localNotes}
                    totalRecordingsCreated={totalRecordingsCreated}
                    searchQuery={searchQuery}
                  />
                }
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    colors={[theme.colors.primary]}
                    tintColor={theme.colors.primary}
                  />
                }
              />
            </View>
          )}
          <ShareNoteModal
            isVisible={isModalVisible}
            onClose={closeShareModal}
            options={currentOptions}
            isGeneratingPDF={isGeneratingPDF}
            isShareAudioLoading={isShareAudioLoading}
            isDownloadAudioLoading={isDownloadAudioLoading}
            onGeneratePDF={generatePDF}
            onShareAsText={shareAsText}
            onShareAudio={shareAudio}
            onDownloadAudio={downloadAudio}
            onShareURL={shareURL}
          />
          <SortModal />
        </Screen>
      </TouchableWithoutFeedback>
      {shouldShowSearchUI && (
        <FloatingActionButtons
          totalRecordingsCreated={totalRecordingsCreated}
        />
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabViewContainer: {
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  headerContainer: {
    backgroundColor: '#FFF',
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.05,
  },
  settingsIcon: {
    width: 24,
    height: 24,
    tintColor: theme.colors.primary,
  },
  sortIcon: {
    width: 30,
    height: 30,
  },
  microphoneIcon: {
    width: 24,
    height: 24,
  },
  searchIcon: {
    width: 15,
    height: 15,
  },
  microphoneText: {
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontSize: 18,
    color: '#FFF',
  },
  topContainer: {
    marginHorizontal: 16,
    marginTop: 10,
  },
  welcomeText: {
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontWeight: '600',
    fontSize: 16,
    color: '#263556',
    marginTop: 20,
    marginBottom: 15,
  },
  microphoneIconContainer: {
    flexDirection: 'row',
    backgroundColor: '#34A853',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    gap: 20,
    width: 230,
    paddingVertical: 10,
  },
  settingsIconContainer: {
    backgroundColor: '#FFF',
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.primary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 70 : 70,
  },
  menuButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    color: theme.text.dark,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  newButton: {
    width: 30,
    height: 30,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContainer: {
    padding: 16,
  },
  noteCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    flex: 1,
  },
  noteDate: {
    fontSize: 12,
    color: '#666',
    marginLeft: 8,
  },
  notePreview: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
  },
  audioIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  audioDuration: {
    fontSize: 12,
    color: theme.colors.primary,
    marginLeft: 4,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 20,
    paddingHorizontal: 20,
    textAlign: 'center',
    marginTop: 100,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#212636',
    textAlign: 'center',
  },
  emptyStateText: {
    fontFamily: FONTS.MANROPE.REGULAR,
    fontSize: 12,
    color: '#71717A',
    textAlign: 'center',
  },
  emptyListContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swipeableContainer: {
    flexDirection: 'row',
    marginBottom: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  deleteAction: {
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 20,
  },
  editAction: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteActionText: {
    color: '#FF3B30',
    fontSize: 12,
    marginTop: 4,
    fontWeight: '600',
  },
  editActionText: {
    color: '#007AFF',
    fontSize: 12,
    marginTop: 4,
    fontWeight: '600',
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    marginVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 12,
    height: 42,
    borderWidth: 2,
    borderColor: '#EAEAEA',
    width: '87%',
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    marginLeft: 8,
    color: '#4E4E4E',
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  noRecordingIcon: {
    width: 147,
    height: 125,
    tintColor: theme.colors.primary,
  },
  clearButton: {
    padding: 4,
  },
  recordingBadge: {
    backgroundColor: '#212636',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
  },
  floatingButtonsContainer: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  uploadIconContainer: {
    backgroundColor: '#34A853',
    width: 68,
    height: 68,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  localNotesSection: {
    marginTop: 10,
    marginBottom: 16,
    backgroundColor: '#FFF8F8',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFE5E5',
    overflow: 'hidden',
  },
  localNotesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#FFEFEF',
    borderBottomWidth: 1,
    borderBottomColor: '#FFE5E5',
  },
  localNotesTitle: {
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontSize: 14,
    color: '#FF6B6B',
    marginLeft: 8,
  },
  localNotesList: {
    padding: 8,
  },
  localNoteContainer: {
    padding: 8,
    paddingTop: 4,
  },
  localNoteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FFE5E5',
  },
  localNoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  localNoteTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  syncIcon: {
    marginRight: 6,
  },
  localNoteTitle: {
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontSize: 14,
    color: '#212636',
    flex: 1,
  },
  localNoteDate: {
    fontFamily: FONTS.MANROPE.REGULAR,
    fontSize: 12,
    color: '#71717A',
  },
  localNoteText: {
    fontFamily: FONTS.MANROPE.REGULAR,
    fontSize: 12,
    color: '#4E4E4E',
    marginBottom: 8,
  },
  localNoteActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  resyncButton: {
    backgroundColor: '#FF6B6B',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 6,
  },
  resyncButtonText: {
    fontFamily: FONTS.MANROPE.MEDIUM,
    fontSize: 12,
    color: '#FFFFFF',
  },
  folderItem: {
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  folderIcon: {
    marginRight: 10,
  },
  folderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  folderName: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#212636',
  },
  folderDate: {
    fontSize: 12,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#71717A',
  },
  viewSelector: {
    flexDirection: 'row',
    marginTop: 10,
    gap: 20,
  },
  viewOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 8,
  },
  activeView: {
    borderBottomWidth: 2,
    borderBottomColor: theme.colors.primary,
  },
  viewOptionText: {
    fontSize: 14,
    fontFamily: FONTS.MANROPE.BOLD,
    fontWeight: '700',
    color: '#7E8180',
  },
  activeViewText: {
    color: theme.colors.primary,
  },
  countContainer: {
    width: 24,
    height: 24,
    borderRadius: 1000,
    borderWidth: 1,
    borderColor: '#7E8180',
    justifyContent: 'center',
    alignItems: 'center',
  },
  countText: {
    fontSize: 12,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontWeight: '600',
    color: '#7E8180',
  },
  activeCountText: {
    color: '#fff',
  },
  activeCountContainer: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  contentBottomPadding: {
    paddingBottom: 130,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 12,
  },
  filterIconContainer: {
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
    width: '80%',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#212636',
    marginBottom: 16,
  },
  sortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  activeSortOption: {
    backgroundColor: '#F5F5F5',
  },
  sortOptionText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#212636',
  },
  activeSortOptionText: {
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: theme.colors.primary,
  },
});
