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
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useSelector, useDispatch} from 'react-redux';
import {theme} from '../constants/THEME';
import {RootState, store} from '../store';
import {Note, setNotes, setTotalNotes} from '../store/slices/notesSlice';
import {
  removeLocalNote,
  updateLocalNote,
} from '../store/slices/localNotesSlice';
import {checkAuthStatus, supabase} from '../lib/supabase';
import moment from 'moment';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {usePostHog} from 'posthog-react-native';
import {FONTS} from '../constants/fonts';
import SettingsIcon from '../assets/Icons/Setting.png';
import SearchIcon from '../assets/Icons/Search.png';
import NoRecordings from '../assets/Placeholders/NoRecordings.png';
import Screen from '../components/Screen';
import Chip from '../components/Chip';
import SwipeableNoteCard from '../components/NoteCard';
import {useShareNote} from '../hooks/useShareNote';
import ShareNoteModal from '../components/ShareNoteModal';
import {useSubscription} from '../hooks/useSubscription';
import Superwall from '@superwall/react-native-superwall';
import * as Sentry from '@sentry/react-native';
import {checkNoteCount, incrementNoteCount} from '../lib/notes.counthelper';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import FloatingActionButtons from '../components/FloatingActionButtons';
import {
  useMarketingServiceHooks,
  identifyUserSuperwall,
  identifyUserFirebase,
} from '../lib/useMarketingServiceHooks';
import RNFS from 'react-native-fs';
import {decode} from 'base64-arraybuffer';
import {generateSummary} from '../utils/generateGeminiSummary';
import {transcribeText} from '../utils/transcriptionGenerator';
import {addNote} from '../store/slices/notesSlice';
import messaging from '@react-native-firebase/messaging';
import {CustomerIO} from 'customerio-reactnative';

const EmptyState = () => {
  return (
    <View style={styles.emptyState}>
      <Image source={NoRecordings} style={styles.noRecordingIcon} />
      <Text style={styles.emptyStateTitle}>No recordings , files Yet</Text>
      <Text style={styles.emptyStateText}>
        Start recording your first session
      </Text>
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
  const [downloadingAudioId, setDownloadingAudioId] = useState<string | null>(
    null,
  );
  const notesLanguage = useSelector(
    (state: RootState) => state.settings.notesLanguage,
  );

  const updateUserPlan = async () => {
    const status = (await Superwall.shared.getSubscriptionStatus()).status;
    if (user?.id) {
      identifyUserSuperwall(user.id, {
        plan: status === 'ACTIVE' ? 'premium' : 'free',
        subscription_status: status,
        subscription_type: 'superwall',
      });
    }
  };

  useEffect(() => {
    updateUserPlan();
  }, [user]);

  useEffect(() => {
    posthog.capture('page_view', {page: 'Notes Screen'});
    // Add a breadcrumb for navigation tracking
    Sentry.addBreadcrumb({
      category: 'navigation',
      message: 'Viewed Notes List Screen',
      level: 'info',
    });
  }, [posthog]);

  const checkForPushNotifications = async () => {
    console.log('********* HELLO ******');
    var options = {ios: {sound: true, badge: true}};
    CustomerIO.pushMessaging
      .showPromptForPushNotifications(options)
      .then(async status => {
        console.log('🚀 ~ checkForPushNotifications ~ status:', status);
        switch (status) {
          case 'GRANTED':
            const fcmToken = await messaging().getToken();
            CustomerIO.registerDeviceToken(fcmToken);
            let token =
              await CustomerIO.pushMessaging.getRegisteredDeviceToken();
            console.log('🚀 ~ checkForPushNotifications ~ token:', token);

            break;
          case 'Denied':
            // App is not authorized to receive push notifications
            // You might need to explain users why your app needs permission to receive push notifications
            break;
          case 'NotDetermined':
            // Push permission status is not determined (Only for iOS)
            break;
        }
      })
      .catch(error => {
        // Failed to show push permission prompt
        console.log(error);
      });
    // try {
    // Check current permission status
    //   const authStatus = await messaging().requestPermission();
    //   const enabled =
    //     authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
    //     authStatus === messaging.AuthorizationStatus.PROVISIONAL;

    //   if (enabled) {
    //     console.log('Push notification permission granted');
    //     // Get FCM token
    //     const token = await messaging().getToken();
    //     console.log('FCM Token:', token);
    //     // identifyUserFirebase(token);
    //     CustomerIO.identify({userId: user.id});
    //     CustomerIO.registerDeviceToken(token).catch(err => {
    //       console.log('❌ Failed to register with Customer.io:', err);
    //     });

    //     // TODO: Send this token to your backend server
    //     // Store the token in your database linked to the user

    //     // Set up foreground message handler
    //     const unsubscribe = messaging().onMessage(async remoteMessage => {
    //       console.log('Foreground message received:', remoteMessage);
    //       // Handle the notification while app is in foreground
    //       // You could show a custom in-app notification here
    //     });

    //     return unsubscribe;
    //   } else {
    //     console.log('Push notification permission denied');
    //   }
    // } catch (error) {
    //   console.error('Error requesting notification permission:', error);
    //   Sentry.captureException(error);
    // }
  };

  useEffect(() => {
    // Set up background/quit state message handler
    messaging().setBackgroundMessageHandler(async remoteMessage => {
      console.log('Background message received:', remoteMessage);
      // Handle background notifications here
    });

    // Request permission and set up foreground handler
    const unsubscribe = checkForPushNotifications();

    return () => {
      // Clean up the subscription when the component unmounts
      if (unsubscribe) {
        unsubscribe.then(fn => fn && fn());
      }
    };
  }, []);

  const deleteNote = async (noteId: string) => {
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
              await fetchNotes();
            }
          },
        },
      ],
    );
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
          title={item.title ? item.title : 'Unsynced Note'}
          date={moment(item.created_at).format('Do MMM, YYYY')}
          isLocalNote={true}
          transcript={item.text.substring(0, 50) + '...'}
          onPress={() => {
            handleResyncNote(item);
            // Alert.alert(
            //   'Unsaved Note',
            //   'This note was not saved to the cloud. What would you like to do?',
            //   [
            //     {
            //       text: 'Sync Now',
            //       onPress: () => handleResyncNote(item),
            //     },
            //     {
            //       text: 'Delete Note',
            //       style: 'destructive',
            //       onPress: () => deleteLocalNote(item.id),
            //     },
            //     {
            //       text: 'Download Audio Only',
            //       onPress: () => downloadAudioOnly(item),
            //     },
            //     {
            //       text: 'Cancel',
            //       style: 'cancel',
            //     },
            //   ],
            // );
          }}
          onShare={() => {}} // Empty function as we don't need share for local notes
          onDelete={() => deleteLocalNote(item.id)}
          isLoading={
            resyncingNoteId === item.id || downloadingAudioId === item.id
          }
        />
      );
    }

    return (
      <SwipeableNoteCard
        title={item.title}
        date={moment(item.created_at).format('Do MMM, YYYY')}
        // @ts-ignore
        onPress={() => navigation.navigate('NoteView', {noteId: item.id})}
        onShare={() => {
          // Update to use our new share functionality
          openShareModal({
            id: item.id,
            summary: item.text,
            audioUrl: item.audio_url,
            title: item.title,
          });
        }}
        onDelete={() => {
          deleteNote(item.id);
        }}
      />
    );
  };

  const fetchNotes = useCallback(async () => {
    try {
      setIsLoading(true);

      // Track notes fetch attempt
      // Sentry.addBreadcrumb({
      //   category: 'notes',
      //   message: 'Fetching notes',
      //   level: 'info',
      //   data: {userId: user?.id},
      // });

      const {data, error} = await supabase
        .from('notes')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', {ascending: false});

      if (error) {
        throw error;
      }

      if (data) {
        dispatch(setNotes(data));

        // Track successful notes fetch
        // Sentry.addBreadcrumb({
        //   category: 'notes',
        //   message: 'Notes fetched successfully',
        //   level: 'info',
        //   data: {
        //     userId: user?.id,
        //     noteCount: data.length,
        //   },
        // });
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
      // You might want to add error handling UI here
    } finally {
      setIsLoading(false);
    }
  }, [user, dispatch]);

  const fetchTotalRecordingsCount = useCallback(async () => {
    try {
      if (!user?.id) return;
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
  }, [user]);

  useEffect(() => {
    fetchNotes();
    fetchTotalRecordingsCount();
  }, [user, fetchNotes, fetchTotalRecordingsCount, notes.length]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchNotes().finally(() => setRefreshing(false));
  }, [fetchNotes]);

  const filteredNotes = useMemo(() => {
    if (!searchQuery.trim()) {
      return notes;
    }
    const query = searchQuery.toLowerCase();
    return notes.filter(
      note =>
        note.title.toLowerCase().includes(query) ||
        note.text.toLowerCase().includes(query),
    );
  }, [notes, searchQuery]);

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
      let summary;
      let title;

      if (!localNote.transcript || localNote.transcript.length === 0) {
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
            const summaryResult = await generateSummary(
              transcriptText,
              notesLanguage,
            );
            summary = summaryResult?.markdown || '';
            title =
              summaryResult?.heading || localNote.title || 'Untitled Note';
          }
        }
      }

      // Save to database
      const {data: noteData, error: dbError} = await supabase
        .from('notes')
        .insert({
          user_id: session?.user.id,
          title: title,
          text: localNote.text,
          summary: summary,
          audio_url: audioPublicUrl,
          duration: localNote.duration,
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
        'Sync Failed',
        'Failed to sync your note. Please try again later.',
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

  const downloadAudioOnly = async (localNote: any) => {
    try {
      setDownloadingAudioId(localNote.id);

      // Check if audio file exists
      const audioExists = await RNFS.exists(localNote.audio_path);
      if (!audioExists) {
        throw new Error('Audio file not found');
      }

      // Define destination path in Downloads folder
      const downloadPath = Platform.select({
        ios: `${RNFS.DocumentDirectoryPath}/Downloads`,
        android: `${RNFS.DownloadDirectoryPath}`,
      });

      // Create Downloads directory if it doesn't exist (iOS only)
      if (Platform.OS === 'ios') {
        const dirExists = await RNFS.exists(downloadPath);
        if (!dirExists) {
          await RNFS.mkdir(downloadPath);
        }
      }

      // Generate a filename with timestamp
      const timestamp = moment().format('YYYYMMDD_HHmmss');
      const destPath = `${downloadPath}/recording_${timestamp}.m4a`;

      // Copy the file
      await RNFS.copyFile(localNote.audio_path, destPath);

      posthog.capture('local_note_audio_downloaded', {
        note_id: localNote.id,
      });

      Alert.alert(
        'Download Complete',
        Platform.OS === 'ios'
          ? 'Audio saved to app Documents/Downloads folder'
          : 'Audio saved to your Downloads folder',
        [{text: 'OK'}],
      );
    } catch (error) {
      console.error('Error downloading audio:', error);
      Sentry.captureException(error, {
        tags: {
          component: 'notes-list',
          action: 'download-local-audio',
        },
        extra: {
          noteId: localNote.id,
        },
      });

      Alert.alert(
        'Download Failed',
        'Failed to download the audio file. Please try again.',
        [{text: 'OK'}],
      );
    } finally {
      setDownloadingAudioId(null);
    }
  };

  // Add this computed value to check if we have any notes (local or cloud)
  const hasAnyNotes = useMemo(() => {
    return filteredNotes.length > 0 || localNotes.length > 0;
  }, [filteredNotes.length, localNotes.length]);

  // Create a custom EmptyState component that checks for local notes
  const EmptyStateComponent = () => {
    // Only show empty state if there are no notes at all (local or cloud)
    if (localNotes.length > 0) {
      return null;
    }

    return (
      <View style={styles.emptyState}>
        <Image source={NoRecordings} style={styles.noRecordingIcon} />
        <Text style={styles.emptyStateTitle}>No recordings yet</Text>
        <Text style={styles.emptyStateText}>
          Tap the button below to start recording
        </Text>
      </View>
    );
  };

  return (
    <Screen style={styles.container}>
      <View style={styles.header}>
        {/* <TouchableOpacity onPress={openDrawer} style={styles.menuButton}>
          <Icon name="menu" size={30} color="#000" />
        </TouchableOpacity> */}
        {isSubscribed || loadingRecording ? (
          <Text style={styles.headerTitle}>Boldnotes</Text>
        ) : (
          <TouchableOpacity
            style={styles.recordingBadge}
            onPress={async () => {
              try {
                trackEvent('initiate_checkout', {
                  totalRecordingsCreated,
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
                Upgrade to Pro <Icon name="crown" size={16} color="#FFFFFF" />
              </Text>
            ) : (
              <Text style={styles.badgeText}>
                {`${3 - totalRecordingsCreated} Remaining`}
              </Text>
            )}
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.settingsIconContainer}
          onPress={() => navigation.navigate('Settings' as never)}>
          <Image source={SettingsIcon} style={styles.settingsIcon} />
        </TouchableOpacity>
        {/* <View style={styles.buttonContainer}>
          {notes.length > 0 && (
            <TouchableOpacity onPress={toggleSearch}>
              <Icon
                name={isSearchVisible ? 'close' : 'magnify'}
                size={24}
                color={theme.colors.primary}
              />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.newButton}
            onPress={() => navigation.navigate('Recording')}>
            <Icon name="plus" size={24} color="white" />
          </TouchableOpacity>
        </View> */}
      </View>

      <View style={styles.searchWrapper}>
        <View style={styles.searchContainer}>
          <Image source={SearchIcon} style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search notes"
            placeholderTextColor="#71717A"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              style={styles.clearButton}>
              <Icon name="close" size={20} color="#666" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Only show welcome message if we have any notes */}
      {hasAnyNotes && (
        <View style={styles.topContainer}>
          <Text style={styles.welcomeText}>Welcome to Boldnotes</Text>
          <Chip label="All Notes" count={filteredNotes.length} />
        </View>
      )}

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={[
            ...localNotes.map(note => ({...note, isLocal: true})),
            ...filteredNotes,
          ]}
          renderItem={({item}) => renderItem({item, isLocalNote: item.isLocal})}
          keyExtractor={item => (item.isLocal ? `local-${item.id}` : item.id)}
          scrollEnabled={hasAnyNotes}
          contentContainerStyle={[
            styles.listContainer,
            !hasAnyNotes && styles.emptyListContainer,
            {paddingBottom: 130},
          ]}
          ListEmptyComponent={<EmptyStateComponent />}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.colors.primary]}
              tintColor={theme.colors.primary}
            />
          }
        />
      )}
      <FloatingActionButtons
        navigation={navigation as NativeStackNavigationProp<any>}
        refreshSubscription={refreshSubscription}
        user={user}
        isSubscribed={isSubscribed}
        notes={notes}
        totalRecordingsCreated={totalRecordingsCreated}
      />
      {/* Add the ShareNoteModal component */}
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  settingsIcon: {
    width: 24,
    height: 24,
  },
  microphoneIcon: {
    width: 24,
    height: 24,
  },
  searchIcon: {
    width: 24,
    height: 24,
  },
  microphoneText: {
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontSize: 18,
    color: '#FFF',
  },
  topContainer: {
    marginHorizontal: 16,
  },
  welcomeText: {
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontSize: 16,
    color: '#212636',
    marginVertical: 10,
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
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EAECF0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    paddingTop: Platform.OS === 'ios' ? 60 : 50,
    // borderBottomWidth: 1,
    borderBottomColor: '#eee',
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
    gap: 10,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.BOLD,
    color: '#212636',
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
    overflow: 'hidden',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    marginHorizontal: 16,
    marginVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 12,
    height: 52,
    borderWidth: 1,
    borderColor: '#E1E1E1',
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    marginLeft: 8,
    color: '#000',
  },
  noRecordingIcon: {
    width: 101,
    height: 101,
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
});
