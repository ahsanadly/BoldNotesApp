import React, {useState} from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  FlatList,
} from 'react-native';
import {useSelector, useDispatch} from 'react-redux';
import {RootState} from '../store';
import {supabase} from '../lib/supabase';
import {addFolder} from '../store/slices/foldersSlice';
import {FONTS} from '../constants/fonts';

interface FolderSelectionModalProps {
  isVisible: boolean;
  onClose: () => void;
  noteId: string;
}

export default function FolderSelectionModal({
  isVisible,
  onClose,
  noteId,
}: FolderSelectionModalProps) {
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const folders = useSelector((state: RootState) => state.folders.folders);
  const user = useSelector((state: RootState) => state.auth.user);
  const dispatch = useDispatch();

  const handleAddToFolder = async (folderId: string) => {
    try {
      const {error} = await supabase.from('folder_notes').insert({
        folder_id: folderId,
        note_id: noteId,
      });

      if (error) throw error;
      onClose();
    } catch (error) {
      console.error('Error adding note to folder:', error);
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;

    try {
      const {data, error} = await supabase
        .from('folders')
        .insert({
          name: newFolderName.trim(),
          user_id: user?.id,
        })
        .select()
        .single();

      if (error) throw error;

      dispatch(addFolder(data));
      setNewFolderName('');
      setShowNewFolderInput(false);

      // Add the note to the newly created folder
      await handleAddToFolder(data.id);
    } catch (error) {
      console.error('Error creating folder:', error);
    }
  };

  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.header}>
            <Text style={styles.title}>Save to Folder</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.closeButton}>✕</Text>
            </TouchableOpacity>
          </View>

          {showNewFolderInput ? (
            <View style={styles.newFolderContainer}>
              <TextInput
                style={styles.input}
                placeholder="Enter folder name"
                value={newFolderName}
                onChangeText={setNewFolderName}
                autoFocus
              />
              <View style={styles.newFolderActions}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => {
                    setShowNewFolderInput(false);
                    setNewFolderName('');
                  }}>
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.createButton}
                  onPress={handleCreateFolder}>
                  <Text style={styles.createButtonText}>Create</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <FlatList
                data={folders}
                keyExtractor={item => item.id}
                renderItem={({item}) => (
                  <TouchableOpacity
                    style={styles.folderItem}
                    onPress={() => handleAddToFolder(item.id)}>
                    <Text style={styles.folderName}>{item.name}</Text>
                  </TouchableOpacity>
                )}
              />
              <TouchableOpacity
                style={styles.newFolderButton}
                onPress={() => setShowNewFolderInput(true)}>
                <Text style={styles.newFolderButtonText}>+ New Folder</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    color: '#212636',
  },
  closeButton: {
    fontSize: 20,
    color: '#666',
  },
  folderItem: {
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  folderName: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#212636',
  },
  newFolderButton: {
    marginTop: 20,
    padding: 15,
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    alignItems: 'center',
  },
  newFolderButtonText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#212636',
  },
  newFolderContainer: {
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
  },
  newFolderActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 15,
    gap: 10,
  },
  cancelButton: {
    padding: 10,
  },
  cancelButtonText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.REGULAR,
    color: '#666',
  },
  createButton: {
    padding: 10,
    backgroundColor: '#212636',
    borderRadius: 8,
  },
  createButtonText: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.MEDIUM,
    color: '#fff',
  },
});
