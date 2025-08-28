import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import moment from 'moment';
import React, {useCallback, useState} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSelector} from 'react-redux';
import CollectionManager from '../components/CollectionManager';
import Header from '../components/Header';
import SwipeableNoteCard from '../components/NoteCard';
import Screen from '../components/Screen';
import ShareNoteModal from '../components/ShareNoteModal';
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
import {useCollectionManager} from '../hooks/useCollectionManager';
import {useShareNote} from '../hooks/useShareNote';
import {supabase} from '../lib/supabase';
import {RootState} from '../store';
import {Collection} from '../store/slices/foldersSlice';
import {Note} from '../store/slices/notesSlice';

export default function FolderScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const {folderId} = route.params as {folderId: string};
  const [notes, setNotes] = useState<Note[] | []>([]);
  const [folder, setFolder] = useState<Collection | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  // Get folder from Redux store for real-time updates
  const folders = useSelector((state: RootState) => state.folders.folders);
  const folderFromStore = folders.find(f => f.id === folderId);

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

  const {showCollectionModal, openCollectionModal, closeCollectionModal} =
    useCollectionManager({
      noteId: selectedNoteId || '',
      isSampleNote: false,
    });

  const fetchFolderAndNotes = useCallback(async () => {
    setLoading(true);
    const {data: folderData} = await supabase
      .from('folders')
      .select('*')
      .eq('id', folderId)
      .single();
    setFolder(folderData);
    // Fetch notes in this folder
    const {data: folderNotes}: any = await supabase
      .from('folder_notes')
      .select('note_id, notes(*)')
      .eq('folder_id', folderId);
    setNotes(folderNotes?.map((fn: {notes: Note[]}) => fn.notes) || []);
    setLoading(false);
  }, [folderId]);

  useFocusEffect(
    useCallback(() => {
      fetchFolderAndNotes();
    }, [fetchFolderAndNotes]),
  );

  // Remove note from folder (not delete note from DB)
  const handleRemoveNoteFromFolder = async (noteId: string) => {
    Alert.alert(
      'Remove from Collection',
      'This will remove the note from the collection',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            await supabase
              .from('folder_notes')
              .delete()
              .eq('folder_id', folderId)
              .eq('note_id', noteId);
            fetchFolderAndNotes();
          },
        },
      ],
    );
  };

  const handleBookmarkPress = (noteId: string) => {
    setSelectedNoteId(noteId);
    openCollectionModal();
  };

  const handleCollectionUpdate = () => {
    fetchFolderAndNotes();
  };

  const renderNote = ({item}: {item: Note}) => (
    <SwipeableNoteCard
      title={item.title}
      date={moment(item.created_at).format('Do MMM, YYYY')}
      // @ts-ignore
      onPress={() => navigation.navigate('NoteView', {noteId: item.id})}
      onShare={() => {
        openShareModal({
          id: item.id,
          summary: item.text,
          audioUrl: item.audio_url,
          title: item.title,
          transcript: item.transcript,
        });
      }}
      onBookmark={() => handleBookmarkPress(item.id)}
      onDelete={() => handleRemoveNoteFromFolder(item.id)}
      folderName={folderFromStore?.name || folder?.name}
    />
  );

  return (
    <Screen>
      <View style={styles.container}>
        <Header
          title={folderFromStore?.name || folder?.name || 'Collection'}
          titleStyle={styles.headerTitle}
          backIconStyle={styles.headerBackIcon}
          backButtonStyle={styles.headerBackButton}
          showBackButton
          onBackPress={() => navigation.goBack()}
        />

        {loading ? (
          <ActivityIndicator
            size="large"
            color={theme.colors.primary}
            style={styles.loadingIndicator}
          />
        ) : notes.length === 0 ? (
          <Text style={styles.emptyText}>No notes in collection</Text>
        ) : (
          <FlatList
            data={notes}
            renderItem={renderNote}
            keyExtractor={item => item.id}
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>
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
        noteId={selectedNoteId || ''}
        onCollectionUpdate={handleCollectionUpdate}
        showCreateFolder
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingIndicator: {
    marginTop: 40,
  },
  emptyText: {
    textAlign: 'center',
    marginTop: 40,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#71717A',
    fontSize: 16,
  },
  listContent: {
    padding: 16,
  },
  headerTitle: {
    color: '#212636',
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontSize: 18,
  },
  headerBackIcon: {
    tintColor: '#000',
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
});
