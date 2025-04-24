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
import {RootState} from '../store';
import {Note, setNotes} from '../store/slices/notesSlice';
import {supabase} from '../lib/supabase';
import moment from 'moment';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {usePostHog} from 'posthog-react-native';
import {FONTS} from '../constants/fonts';
import SettingsIcon from '../assets/Icons/Setting.png';
import SearchIcon from '../assets/Icons/Search.png';
import MicrophoneIcon from '../assets/Icons/Microphone.png';
import NoRecordings from '../assets/Placeholders/NoRecordings.png';
import Screen from '../components/Screen';
import Chip from '../components/Chip';
import SwipeableNoteCard from '../components/NoteCard';
import {useShareNote} from '../hooks/useShareNote';
import ShareNoteModal from '../components/ShareNoteModal';
import {useSubscription} from '../hooks/useSubscription';
import Superwall from '@superwall/react-native-superwall';
import * as Sentry from '@sentry/react-native';
import {checkNoteCount} from '../lib/notes.counthelper';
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
  } = useShareNote();
  const [totalRecordingsCreated, setTotalRecordingsCreated] = useState(0);

  useEffect(() => {
    posthog.capture('page_view', {page: 'Notes Screen'});
    // Add a breadcrumb for navigation tracking
    Sentry.addBreadcrumb({
      category: 'navigation',
      message: 'Viewed Notes List Screen',
      level: 'info',
    });
  }, [posthog]);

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

  const renderItem = ({item}: {item: Note}) => {
    return (
      <SwipeableNoteCard
        title={item.title}
        date={moment(item.created_at).format('Do MMM, YYYY')}
        // @ts-ignore
        onPress={() => navigation.navigate('NoteView', {noteId: item.id})}
        onShare={() => {
          // Update to use our new share functionality
          openShareModal({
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
      Sentry.addBreadcrumb({
        category: 'notes',
        message: 'Fetching notes',
        level: 'info',
        data: {userId: user?.id},
      });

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
        Sentry.addBreadcrumb({
          category: 'notes',
          message: 'Notes fetched successfully',
          level: 'info',
          data: {
            userId: user?.id,
            noteCount: data.length,
          },
        });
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
  }, [user, fetchNotes, fetchTotalRecordingsCount]);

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

      <View style={styles.searchContainer}>
        <Image source={SearchIcon} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search files"
          value={searchQuery}
          placeholderTextColor="#4E4E4E"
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
      {filteredNotes.length > 0 && (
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
          data={filteredNotes}
          renderItem={renderItem}
          keyExtractor={item => item.id}
          scrollEnabled={filteredNotes.length > 0}
          contentContainerStyle={[
            styles.listContainer,
            filteredNotes.length === 0 && styles.emptyListContainer,
            {paddingBottom: 130},
          ]}
          ListEmptyComponent={<EmptyState />}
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
      <View style={styles.floatingButtonsContainer}>
        <TouchableOpacity
          style={styles.microphoneIconContainer}
          onPress={async () => {
            try {
              await refreshSubscription();
              const totalCount = await checkNoteCount(user?.id);
              if (isSubscribed || totalCount < 3) {
                navigation.navigate('Recording' as never);
              } else {
                await Superwall.shared.register({
                  placement: 'RecordNote',
                });
              }
            } catch (error) {
              console.error('Error navigating to recording:', error);
              Sentry.captureException(error, {
                tags: {
                  component: 'notes-list',
                  action: 'navigate-to-recording',
                },
                extra: {
                  isSubscribed,
                  noteCount: notes.length,
                  totalRecordingsCreated,
                },
              });
            }
          }}>
          <View style={styles.settingsIconContainer}>
            <Image source={MicrophoneIcon} style={styles.microphoneIcon} />
          </View>
          <Text style={styles.microphoneText}>Start Recording</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.uploadIconContainer}
          onPress={async () => {
            try {
              await refreshSubscription();
              const totalCount = await checkNoteCount(user?.id);
              if (isSubscribed || totalCount < 3) {
                navigation.navigate('FileUpload' as never);
              } else {
                await Superwall.shared.register({
                  placement: 'RecordNote',
                });
              }
            } catch (error) {
              console.error('Error navigating to file upload:', error);
              Sentry.captureException(error, {
                tags: {
                  component: 'notes-list',
                  action: 'navigate-to-file-upload',
                },
                extra: {
                  isSubscribed,
                  noteCount: notes.length,
                  totalRecordingsCreated,
                },
              });
            }
          }}>
          <Icon name="file-upload" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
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
});
