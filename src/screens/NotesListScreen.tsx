import React, {useEffect, useState, useMemo, useRef} from 'react';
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
  Animated,
  Image,
  Share,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {useSelector, useDispatch} from 'react-redux';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {theme} from '../constants/THEME';
import {RootState} from '../store';
import {Note, resetNotes, setNotes} from '../store/slices/notesSlice';
import {resetTranscript} from '../store/slices/transcriptSlice';
import {logout} from '../store/slices/authSlice';
import {supabase} from '../lib/supabase';
import moment from 'moment';
import {Swipeable} from 'react-native-gesture-handler';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import RecordingScreeniOS from './RecordingScreen/ios';
import {usePostHog} from 'posthog-react-native';
import {FONTS} from '../constants/fonts';
// import Superwall from '@superwall/react-native-superwall';
import SettingsIcon from '../assets/Icons/Setting.png';
import SearchIcon from '../assets/Icons/Search.png';
import MicrophoneIcon from '../assets/Icons/Microphone.png';
import NoRecordings from '../assets/Placeholders/NoRecordings.png';
import Screen from '../components/Screen';
import Chip from '../components/Chip';
import SwipeableNoteCard from '../components/NoteCard';

type RootStackParamList = {
  Recording: undefined;
  NoteView: {noteId: string};
  NotesList: undefined;
  Paywall: undefined;
};

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const EmptyState = ({
  isSearching,
  searchQuery,
}: {
  isSearching: boolean;
  searchQuery: string;
}) => {
  // if (isSearching) {
  return (
    <View style={styles.emptyState}>
      <Image source={NoRecordings} style={styles.noRecordingIcon} />
      <Text style={styles.emptyStateTitle}>No recordings , files Yet</Text>
      <Text style={styles.emptyStateText}>
        Start recording your first session
      </Text>
    </View>
  );
  // }

  // return <RecordingScreeniOS hideHeader={true} />;
};

export default function NotesListScreen() {
  const navigation = useNavigation<NavigationProp>();
  const notes = useSelector((state: RootState) => state.notes.notes);
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();
  const [isLoading, setIsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [isSearchVisible, setIsSearchVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchBarHeight = useRef(new Animated.Value(0)).current;
  const searchBarOpacity = useRef(new Animated.Value(0)).current;
  const posthog = usePostHog();

  useEffect(() => {
    posthog.capture('page_view', {page: 'Notes Screen'});
  }, [posthog]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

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
            const updatedNotes = notes.filter(note => note.id !== noteId);
            dispatch(setNotes(updatedNotes));

            try {
              const {error: noteError} = await supabase
                .from('notes')
                .delete()
                .eq('id', noteId);

              if (noteError) throw noteError;

              const {error: storageError} = await supabase.storage
                .from('recordings')
                .remove([`${noteId}.m4a`]);

              if (storageError) throw storageError;
            } catch (error) {
              console.error('Error deleting note:', error);
              await fetchNotes();
            }
          },
        },
      ],
    );
  };

  const editNoteTitle = async (noteId: string, currentTitle: string) => {
    Alert.prompt(
      'Edit Note Title',
      'Enter new title for the note',
      async newTitle => {
        if (newTitle && newTitle !== currentTitle) {
          const updatedNotes = notes.map(note =>
            note.id === noteId ? {...note, title: newTitle} : note,
          );
          dispatch(setNotes(updatedNotes));

          try {
            const {error} = await supabase
              .from('notes')
              .update({title: newTitle})
              .eq('id', noteId);

            if (error) throw error;
          } catch (error) {
            console.error('Error updating note title:', error);
            await fetchNotes();
          }
        }
      },
      'plain-text',
      currentTitle,
    );
  };

  const renderRightActions = (item: Note, dragX: any, swipeableRow: any) => {
    return (
      <View style={styles.swipeableContainer}>
        <TouchableOpacity
          style={styles.deleteAction}
          onPress={() => {
            swipeableRow.close();
            deleteNote(item.id);
          }}>
          <Icon name="delete-outline" size={28} color="#FF3B30" />
          <Text style={styles.deleteActionText}>Delete</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.editAction}
          onPress={() => {
            swipeableRow.close();
            editNoteTitle(item.id, item.title);
          }}>
          <Icon name="pencil-outline" size={28} color="#007AFF" />
          <Text style={styles.editActionText}>Edit</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderItem = ({item}: {item: Note}) => {
    return (
      // <Swipeable
      //   renderRightActions={(progress, dragX, swipeableRow) =>
      //     renderRightActions(item, dragX, swipeableRow)
      //   }
      //   rightThreshold={40}
      //   overshootRight={false}>
      //   <TouchableOpacity
      //     style={styles.noteCard}
      //     onPress={() => navigation.navigate('NoteView', {noteId: item.id})}>
      //     <View style={styles.noteHeader}>
      //       <Text style={styles.noteTitle} numberOfLines={1}>
      //         {item.title}
      //       </Text>
      //       <Text style={styles.noteDate}>
      //         {moment(item.created_at).fromNow()}
      //       </Text>
      //     </View>
      //     <Text style={styles.notePreview} numberOfLines={2}>
      //       {item.text}
      //     </Text>
      //     <View style={styles.audioIndicator}>
      //       <Icon name="microphone" size={16} color={theme.colors.primary} />
      //       <Text style={styles.audioDuration}>
      //         {formatDuration(item.duration)}
      //       </Text>
      //     </View>
      //   </TouchableOpacity>
      // </Swipeable>
      <SwipeableNoteCard
        title={item.title}
        date={moment(item.created_at).format('Do MMM, YYYY')}
        onPress={() => navigation.navigate('NoteView', {noteId: item.id})}
        onShare={() => {
          // Handle sharing functionality
          // Share.share({
          //   message: item.content || item.title,
          //   title: item.title,
          // });
        }}
        onDelete={() => {
          deleteNote(item.id);
        }}
      />
    );
  };

  const handlePremiumPress = () => {
    // try {
    //   Superwall.shared.register({
    //     placement: 'get_more_notes',
    //     feature: () => {
    //       Alert.alert(
    //         'Congratulations, you are a pro member on BoldNotes now!',
    //       );
    //     },
    //   });
    // } catch (error) {
    //   console.error('Error registering placement:', error);
    // }
  };

  const openDrawer = () => {
    navigation.openDrawer();
  };

  useEffect(() => {
    fetchNotes();
  }, [user]);

  const fetchNotes = async () => {
    try {
      setIsLoading(true);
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
      }
    } catch (error) {
      console.error('Error fetching notes:', error);
      // You might want to add error handling UI here
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchNotes().finally(() => setRefreshing(false));
  }, []);

  const filteredNotes = useMemo(() => {
    if (!searchQuery.trim()) return notes;
    const query = searchQuery.toLowerCase();
    return notes.filter(
      note =>
        note.title.toLowerCase().includes(query) ||
        note.text.toLowerCase().includes(query),
    );
  }, [notes, searchQuery]);

  const toggleSearch = () => {
    if (isSearchVisible) {
      // Animate out
      Animated.parallel([
        Animated.timing(searchBarHeight, {
          toValue: 0,
          duration: 300,
          useNativeDriver: false,
        }),
        Animated.timing(searchBarOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: false,
        }),
      ]).start(() => {
        setIsSearchVisible(false);
        setSearchQuery('');
      });
    } else {
      // Animate in
      setIsSearchVisible(true);
      Animated.parallel([
        Animated.timing(searchBarHeight, {
          toValue: 72, // Height of search container + margins
          duration: 300,
          useNativeDriver: false,
        }),
        Animated.timing(searchBarOpacity, {
          toValue: 1,
          duration: 200,
          useNativeDriver: false,
        }),
      ]).start();
    }
  };

  return (
    <Screen style={styles.container}>
      <View style={styles.header}>
        {/* <TouchableOpacity onPress={openDrawer} style={styles.menuButton}>
          <Icon name="menu" size={30} color="#000" />
        </TouchableOpacity> */}
        <Text style={styles.headerTitle}>Boldnotes</Text>
        <TouchableOpacity style={styles.settingsIconContainer}>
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
          ]}
          ListEmptyComponent={
            <EmptyState
              isSearching={isSearchVisible && searchQuery.length > 0}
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
      )}
      <TouchableOpacity
        style={styles.microphoneIconContainer}
        onPress={() => navigation.navigate('Recording')}>
        <View style={styles.settingsIconContainer}>
          <Image source={MicrophoneIcon} style={styles.microphoneIcon} />
        </View>
        <Text style={styles.microphoneText}>Start Recording</Text>
      </TouchableOpacity>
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
    fontFamily: FONTS.LATO.MEDIUM,
    fontSize: 17,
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
    width: 250,
    paddingVertical: 10,
    position: 'absolute',
    bottom: 50,
    alignSelf: 'center',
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
});
