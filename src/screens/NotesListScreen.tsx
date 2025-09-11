/* eslint-disable react-hooks/exhaustive-deps */
import messaging from '@react-native-firebase/messaging';
import {
  NavigationProp,
  useFocusEffect,
  useNavigation,
} from '@react-navigation/native';
import * as Sentry from '@sentry/react-native';
import Superwall from '@superwall/react-native-superwall';
import {CustomerIO} from 'customerio-reactnative';
import moment from 'moment';
import {
  useFeatureFlag,
  useFeatureFlagWithPayload,
  usePostHog,
} from 'posthog-react-native';
import React, {memo, useCallback, useEffect, useMemo, useState} from 'react';
import {useTranslation} from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import RNFS from 'react-native-fs';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {useDispatch, useSelector} from 'react-redux';
import ProfileIcon from '../assets/Icons/Person.png';
import SearchIcon from '../assets/Icons/Search.png';
import SortIcon from '../assets/Icons/Sort.png';
import NoRecordings from '../assets/Placeholders/NoRecordings.png';
import CollectionManager from '../components/CollectionManager';
import EditFolderModal from '../components/EditFolderModal';
import FloatingActionButtons from '../components/FloatingActionButtons';

import appsFlyer from 'react-native-appsflyer';
import AnnouncementModal from '../components/AnnouncementModal';
import LogoHeader from '../components/Header/LogoHeader';
import SwipeableNoteCard from '../components/NoteCard';
import Screen from '../components/Screen';
import ShareNoteModal from '../components/ShareNoteModal';
import SortModal from '../components/SortModal';
import SwipeableFolderCard from '../components/SwipeableFolderCard';
import UpgradeToPro from '../components/UpgradeToPro';
import WelcomeModal from '../components/WelcomeModal';
import {FONTS} from '../constants/fonts';
import {SAMPLE_NOTE} from '../constants/sampleNote';
import {theme} from '../constants/THEME';
import {useCollectionManager} from '../hooks/useCollectionManager';
import {useShareNote} from '../hooks/useShareNote';
import {useSubscription} from '../hooks/useSubscription';
import {useWelcomeScreen} from '../hooks/useWelcomeScreen';
import {checkNoteCount} from '../lib/notes.counthelper';
import {checkAuthStatus, supabase} from '../lib/supabase';
import {useMarketingServiceHooks} from '../lib/useMarketingServiceHooks';
import {RootState} from '../store';
import {setFolders, updateFolder} from '../store/slices/foldersSlice';
import {removeLocalNote} from '../store/slices/localNotesSlice';
import {
  Note,
  ProcessingNote,
  removeProcessingNote,
  setNotes,
  setTotalNotes,
} from '../store/slices/notesSlice';
import {handleResyncNote} from '../utils/resyncNote';

type SortOption = 'newest' | 'oldest' | 'az' | 'za';

// Helper function to format date with "Today at" and "Yesterday at" for recent dates
const formatNoteDate = (dateString: string) => {
  const now = moment();
  const noteDate = moment(dateString);
  const timeString = noteDate.format('h:mm A'); // e.g., "6:30 PM"

  if (noteDate.isSame(now, 'day')) {
    return `Today at ${timeString}`;
  } else if (noteDate.isSame(now.clone().subtract(1, 'day'), 'day')) {
    return `Yesterday at ${timeString}`;
  } else {
    return noteDate.format('Do MMM, YYYY');
  }
};

// Memoize the EmptyStateComponent
const EmptyStateComponent = memo(
  ({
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
          <Text style={styles.emptyStateTitle}>
            {t('tap_to_record_description')}
          </Text>
        )}
      </View>
    );
  },
);

type RootStackParamList = {
  NoteView: {noteId: string};
  Processing: {processingNoteId: string};
  FolderScreen: {folderId: string; folderName: string};
  Settings: undefined;
  Recording: {isLiveActivityEnabled?: boolean};
  FileUpload: undefined;
  YoutubeLink: undefined;
  Events: undefined;
};

export default function NotesListScreen() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const notes = useSelector((state: RootState) => state.notes.notes);
  const processingNotes = useSelector(
    (state: RootState) => state.notes.processingNotes,
  );
  const user = useSelector((state: RootState) => state.auth.user);
  const googleAccessToken = useSelector(
    (state: RootState) => state.auth.googleAccessToken,
  );

  console.log('🚀 ~ NotesListScreen ~ googleAccessToken:', googleAccessToken);

  const dispatch = useDispatch();
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const {isSubscribed, refresh: refreshSubscription} = useSubscription();
  const posthog = usePostHog();
  const [loadingRecording, setLoadingRecording] = useState(false);
  const [variant, payload] = useFeatureFlagWithPayload('free-recording-limit');
  const [announcementVariant, announcementPayload] =
    useFeatureFlagWithPayload('in-app-modal');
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
  const [totalRecordingsCreated, setTotalRecordingsCreated] = useState(0);
  const {trackEvent} = useMarketingServiceHooks();
  const localNotes = useSelector((state: RootState) => state.localNotes.notes);
  const [resyncingNoteId, setResyncingNoteId] = useState<string | null>(null);
  const notesLanguage = useSelector(
    (state: RootState) => state.settings.notesLanguage,
  );
  const generateShareUrls = useSelector(
    (state: RootState) => state.settings.generateShareUrls,
  );
  const [activeView, setActiveView] = useState<'all' | 'folders'>('all');
  const folders = useSelector((state: RootState) => state.folders.folders);
  const [isSortModalVisible, setIsSortModalVisible] = useState(false);
  const [sortOption, setSortOption] = useState<SortOption>('newest');
  const {t} = useTranslation();
  const isWelcomeScreenEnabled = useFeatureFlag(
    'welcome-screen-data-collection',
  );
  const isCalendarEnabled = useFeatureFlag('calendar-integration');
  const showSampleNote = useFeatureFlag('sample-recording-note');

  useEffect(() => {
    appsFlyer.getAppsFlyerUID((error, uid) => {
      if (error) {
        console.error('Error getting AppsFlyer UID:', error);
      } else {
        console.log('AppsFlyer UID:', uid);
      }
    });
  }, []);

  // Welcome screen hook
  const {
    showWelcomeModal,
    isLoading: isWelcomeLoading,
    handleWelcomeOptionSelect,
    closeWelcomeModal,
  } = useWelcomeScreen(user?.id, isWelcomeScreenEnabled);

  // Collection manager state
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [showEditFolderModal, setShowEditFolderModal] = useState(false);
  const [editingFolder, setEditingFolder] = useState<any>(null);
  const {
    showCollectionModal,
    openCollectionModal,
    closeCollectionModal,
    handleCollectionChange,
    fetchNoteFolders,
  } = useCollectionManager({
    noteId: selectedNoteId || '',
    isSampleNote: selectedNoteId === SAMPLE_NOTE.id,
  });

  useEffect(() => {
    if (user?.id) {
      Superwall.shared.identify(user.id);
      Superwall.shared.setUserAttributes({
        email: user.email,
        subscription_status: isSubscribed ? 'active' : 'inactive',
        subscription_type: 'superwall',
      });
    }
  }, [user?.id, isSubscribed]);

  const handleBookmarkPress = (noteId: string) => {
    setSelectedNoteId(noteId);
    openCollectionModal();
  };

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

  const checkForPushNotifications = async () => {
    var options = {ios: {sound: true, badge: true}};

    CustomerIO.pushMessaging
      .showPromptForPushNotifications(options)
      .then(async status => {
        switch (status) {
          case 'GRANTED':
            const fcmToken = await messaging().getToken();
            CustomerIO.registerDeviceToken(fcmToken);
            CustomerIO.identify({
              userId: user?.id,
              traits: {
                isPushEnabled: true,
              },
            });
            posthog.identify(user?.id, {
              isPushEnabled: true,
            });
            break;
          case 'DENIED':
            CustomerIO.identify({
              userId: user?.id,
              traits: {
                isPushEnabled: false,
              },
            });
            posthog.identify(user?.id, {
              isPushEnabled: false,
            });
            break;
          case 'NOTDETERMINED':
            CustomerIO.identify({
              userId: user?.id,
              traits: {
                isPushEnabled: false,
              },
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

  const deleteProcessingNote = (noteId: string) => {
    Alert.alert(
      'Delete Processing Note',
      'Are you sure you want to delete this processing note?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            try {
              // Track deletion attempt
              Sentry.addBreadcrumb({
                category: 'notes',
                message: 'Processing note deletion initiated',
                level: 'info',
                data: {noteId},
              });

              dispatch(removeProcessingNote(noteId));

              // Track successful deletion
              Sentry.addBreadcrumb({
                category: 'notes',
                message: 'Processing note deleted successfully',
                level: 'info',
                data: {noteId},
              });
            } catch (error) {
              console.error('Error deleting processing note:', error);
              Sentry.captureException(error, {
                tags: {
                  component: 'notes-list',
                  action: 'delete-processing-note',
                },
                extra: {
                  noteId,
                },
              });
            }
          },
        },
      ],
    );
  };

  // Move function declarations before they're used in useCallback
  const handleResyncNoteWrapper = async (localNote: any) => {
    await handleResyncNote({
      localNote,
      user,
      dispatch,
      posthog,
      notesLanguage,
      fetchNotes,
      fetchTotalRecordingsCount,
      setResyncingNoteId,
      generateShareUrls,
    });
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

  // Enhanced keyboard dismiss handler
  const dismissKeyboard = useCallback(() => {
    console.log('Dismissing keyboard');
    Keyboard.dismiss();
  }, []);

  // Move other functions that are used in useCallback dependencies
  const filteredNotes = useMemo(() => {
    // If no notes and no local notes, and not searching, show the sample note
    if (
      showSampleNote &&
      !searchQuery.trim() &&
      notes.length === 0 &&
      localNotes.length === 0
    ) {
      return [SAMPLE_NOTE];
    }
    if (!searchQuery.trim()) {
      return notes;
    }
    const query = searchQuery.toLowerCase();
    return notes.filter(
      note =>
        note.title.toLowerCase().includes(query) ||
        note.text.toLowerCase().includes(query),
    );
  }, [notes, localNotes.length, searchQuery, showSampleNote]);

  // Check if we should show the sample note with empty state
  const shouldShowSampleWithEmptyState = useMemo(() => {
    return (
      showSampleNote &&
      !searchQuery.trim() &&
      notes.length === 0 &&
      localNotes.length === 0
    );
  }, [showSampleNote, searchQuery, notes.length, localNotes.length]);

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

  const handleEditFolder = async (folder: any) => {
    setEditingFolder(folder);
    setShowEditFolderModal(true);
  };

  // Optimize the renderItem function with useCallback and memoization
  const renderItem = useCallback(
    ({
      item,
      isLocalNote = false,
      isProcessingNote = false,
    }: {
      item: Note | ProcessingNote | any;
      isLocalNote?: boolean;
      isProcessingNote?: boolean;
    }) => {
      // Handle empty state item
      if (item.isEmptyState) {
        return (
          <EmptyStateComponent
            key="empty-state"
            activeView={activeView}
            localNotes={localNotes}
            totalRecordingsCreated={totalRecordingsCreated}
            searchQuery={searchQuery}
          />
        );
      }

      if (isLocalNote) {
        return (
          <SwipeableNoteCard
            key={`local-${item.id}`}
            title={
              item.title
                ? item?.title
                : `New Bold Note - ${new Date().toLocaleDateString('en-US', {
                    weekday: 'long',
                  })}`
            }
            date={item.created_at ? formatNoteDate(item.created_at) : '-'}
            isLocalNote={true}
            transcript={item.text ? item.text.substring(0, 50) + '...' : '-'}
            folderName={null} // Local notes don't have folders
            onPress={() => {
              handleResyncNoteWrapper(item);
            }}
            onShare={() => {}} // Empty function as we don't need share for local notes
            onDelete={() => deleteLocalNote(item.id)}
            isLoading={resyncingNoteId === item.id}
          />
        );
      }

      if (isProcessingNote) {
        return (
          <SwipeableNoteCard
            key={`processing-${item.id}`}
            title={item.title || 'Processing...'}
            date={item.created_at ? formatNoteDate(item.created_at) : '-'}
            isProcessing={true}
            onPress={() => {
              // Navigate to processing screen to show current progress
              console.log(
                '🔄 Navigating to Processing screen for note:',
                item.id,
              );
              navigation.navigate('Processing', {processingNoteId: item.id});
            }}
            onShare={() => {}} // No share for processing notes
            onDelete={() => deleteProcessingNote(item.id)}
            disableSwipe={true}
          />
        );
      }

      // This is a note, not a folder!
      const isSampleNote = item.id === SAMPLE_NOTE.id;
      return (
        <SwipeableNoteCard
          key={item.id}
          title={item?.title || 'Untitled Note'}
          date={item.created_at ? formatNoteDate(item.created_at) : '-'}
          folderName={item?.folder_name}
          isYoutube={item.youtube_url}
          // @ts-ignore
          onPress={() => navigation.navigate('NoteView', {noteId: item.id})}
          onShare={() => {
            console.log(item);
            openShareModal({
              id: item.id,
              summary: item.summary,
              audioUrl: item.audio_url,
              title: item.title,
              transcript: item.transcript,
            });
          }}
          onBookmark={() => handleBookmarkPress(item.id)}
          onDelete={() => deleteNote(item.id)}
          disableSwipe={false}
          isSampleNote={isSampleNote}
          isPublicNote={item.public_note}
        />
      );
    },
    [
      activeView,
      localNotes,
      totalRecordingsCreated,
      searchQuery,
      resyncingNoteId,
      navigation,
      openShareModal,
      handleBookmarkPress,
      deleteNote,
      deleteProcessingNote,
      deleteLocalNote,
      handleResyncNoteWrapper,
    ],
  );

  // Optimize the keyExtractor function
  const keyExtractor = useCallback(
    (item: any, index: number) => {
      if (activeView === 'all') {
        if (item.isEmptyState) return 'empty-state';
        if (item.isLocal) return `local-${item.id}`;
        if (item.isProcessing) return `processing-${item.id}`;
        return item.id;
      }
      return item.id;
    },
    [activeView],
  );

  // Optimize the data structure for FlatList
  const flatListData = useMemo(() => {
    if (activeView === 'all') {
      const data: any[] = [
        ...processingNotes.map(note => ({
          ...note,
          isProcessing: true,
        })),
        ...localNotes.map(note => ({...note, isLocal: true})),
        ...getSortedNotes(),
      ];

      // Add empty state item when showing sample note
      if (shouldShowSampleWithEmptyState) {
        data.push({id: 'empty-state', isEmptyState: true});
      }

      return data;
    }
    return folders;
  }, [
    activeView,
    processingNotes,
    localNotes,
    getSortedNotes,
    shouldShowSampleWithEmptyState,
    folders,
  ]);

  // Optimize the renderItem wrapper for FlatList
  const renderFlatListItem = useCallback(
    ({item}: {item: any}) => {
      if (activeView === 'all') {
        return renderItem({
          item,
          isLocalNote: item.isLocal,
          isProcessingNote: item.isProcessing,
        });
      }

      return (
        <SwipeableFolderCard
          key={item.id}
          folder={item}
          onPress={() => {
            dismissKeyboard();
            // @ts-ignore
            navigation.navigate('FolderScreen', {
              folderId: item.id,
            });
          }}
          onDelete={handleDeleteFolder}
          onEdit={handleEditFolder}
        />
      );
    },
    [
      activeView,
      renderItem,
      dismissKeyboard,
      navigation,
      handleDeleteFolder,
      handleEditFolder,
    ],
  );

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
      fetchFolders();
    }, []),
  );

  useEffect(() => {
    fetchTotalRecordingsCount();
    fetchNotes();
    fetchFolders();
  }, [user]);

  // Add this new useEffect to handle automatic paywall popup
  useEffect(() => {
    if (user?.id) {
      const showPaywallIfNeeded = async () => {
        try {
          if (!isSubscribed) {
            await Superwall.shared.register({
              placement: 'NotesListScreen',
            });
            trackEvent('subscription_viewed', {
              user_id: user?.id,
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
  }, [isSubscribed, user?.id]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchTotalRecordingsCount();
    fetchFolders();
    fetchNotes().finally(() => setRefreshing(false));
  }, []);

  const hasAnyNotes = useMemo(() => {
    return filteredNotes.length > 0 || localNotes.length > 0;
  }, [filteredNotes.length, localNotes.length]);

  // Add a new condition to show UI when searching
  const shouldShowSearchUI = useMemo(() => {
    return hasAnyNotes || searchQuery.length > 0;
  }, [hasAnyNotes, searchQuery.length]);

  const handleSaveFolderName = async (newName: string) => {
    if (!editingFolder) return;

    try {
      const {error} = await supabase
        .from('folders')
        .update({name: newName})
        .eq('id', editingFolder.id);
      if (error) throw error;
      onRefresh();
      dispatch(updateFolder({id: editingFolder.id, name: newName}));
    } catch (error) {
      console.error('Error updating folder:', error);
      Alert.alert('Error', 'Failed to update collection name');
    }
  };

  // Add the sort options array
  const sortOptions = [
    {label: t('newest_to_oldest'), value: 'newest'},
    {label: t('oldest_to_newest'), value: 'oldest'},
    {label: t('a_to_z'), value: 'az'},
    {label: t('z_to_a'), value: 'za'},
  ];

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

  const isTrialEnabled = useFeatureFlag('trial-ability-toggle');

  // Handle announcement modal
  const shouldShowAnnouncement = announcementVariant && announcementPayload;
  const handleAnnouncementClose = () => {
    // Modal will handle its own dismissal logic
  };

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
                <UpgradeToPro
                  isTrialEnabled={isTrialEnabled}
                  totalRecordingsCreated={totalRecordingsCreated}
                  recordingLimit={payload ? payload?.recording_limit : 3}
                />
              )}
              <View style={styles.headerRight}>
                {isCalendarEnabled && (
                  <TouchableOpacity
                    style={styles.settingsIconContainer}
                    onPress={() => navigation.navigate('Events' as never)}>
                    <Icon
                      name="calendar"
                      size={24}
                      color={theme.colors.primary}
                    />
                  </TouchableOpacity>
                )}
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
              {/* <Text style={styles.welcomeText}>
                {activeView === 'all'
                  ? t('welcome')
                  : t('Collection - Bold Notes')}
              </Text> */}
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
                data={flatListData}
                renderItem={renderFlatListItem}
                keyExtractor={keyExtractor}
                scrollEnabled={shouldShowSearchUI}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                scrollEventThrottle={16}
                showsVerticalScrollIndicator={true}
                contentContainerStyle={[
                  styles.listContainer,
                  styles.contentBottomPadding,
                ]}
                ListEmptyComponent={
                  shouldShowSampleWithEmptyState ? null : (
                    <EmptyStateComponent
                      activeView={activeView}
                      localNotes={localNotes}
                      totalRecordingsCreated={totalRecordingsCreated}
                      searchQuery={searchQuery}
                    />
                  )
                }
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    colors={[theme.colors.primary]}
                    tintColor={theme.colors.primary}
                  />
                }
                // Add performance optimizations
                removeClippedSubviews={true}
                maxToRenderPerBatch={10}
                windowSize={10}
                initialNumToRender={10}
                getItemLayout={undefined} // Remove if you have variable height items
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
            isShareTranscriptLoading={isShareTranscriptLoading}
            onGeneratePDF={generatePDF}
            onShareAsText={shareAsText}
            onShareAudio={shareAudio}
            onDownloadAudio={downloadAudio}
            onShareTranscript={shareTranscript}
            onShareURL={() => shareURL()}
          />
          <SortModal
            isModalVisible={isSortModalVisible}
            onCloseModal={() => setIsSortModalVisible(false)}
            currentSortOption={sortOption}
            onSelectSortOption={option => setSortOption(option as SortOption)}
            sortOptions={sortOptions}
            title={t('sort_by')}
          />
          <CollectionManager
            isVisible={showCollectionModal}
            onClose={closeCollectionModal}
            noteId={selectedNoteId || ''}
            onCollectionChange={handleCollectionChange}
            onCollectionUpdate={() => {
              // Refetch notes to get updated folder information
              fetchNotes();
              fetchFolders();
            }}
            showCreateFolder
            isSampleNote={selectedNoteId === SAMPLE_NOTE.id}
          />
          <EditFolderModal
            isVisible={showEditFolderModal}
            onClose={() => setShowEditFolderModal(false)}
            onSave={handleSaveFolderName}
            currentName={editingFolder?.name || ''}
          />
          <WelcomeModal
            isVisible={showWelcomeModal}
            onClose={closeWelcomeModal}
            onSelectOption={handleWelcomeOptionSelect}
          />
          {shouldShowAnnouncement && (
            <AnnouncementModal
              isVisible={shouldShowAnnouncement}
              onClose={handleAnnouncementClose}
              title={announcementPayload?.title || ''}
              description={announcementPayload?.description || ''}
              modalId="calendar-integration-announcement"
            />
          )}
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
    marginTop: 40,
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
    width: 93.68,
    height: 80,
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
  calendarIconContainer: {
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    width: 40,
    height: 40,
    marginRight: 8,
  },
  upcomingContainer: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  upcomingTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: theme.text.primary,
    marginLeft: 12,
    marginBottom: 6,
  },
});
