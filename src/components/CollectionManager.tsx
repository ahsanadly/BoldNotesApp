import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Image,
  StyleSheet,
} from 'react-native';
import {useSelector, useDispatch} from 'react-redux';
import Modal from 'react-native-modal';
import MaterialIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import {theme} from '../constants/THEME';
import {FONTS} from '../constants/fonts';
import {RootState} from '../store';
import {setFolders} from '../store/slices/foldersSlice';
import {supabase} from '../lib/supabase';
import {useTranslation} from 'react-i18next';
import SaveSmallIcon from '../assets/Icons/SaveSmall.png';
import CheckIcon from '../assets/Icons/Check.png';
import PlusIcon from '../assets/Icons/Plus.png';

interface CollectionManagerProps {
  isVisible: boolean;
  onClose: () => void;
  noteId: string;
  onCollectionChange?: (folderIds: string[]) => void;
  onCollectionUpdate?: () => void;
  showCreateFolder?: boolean;
  isSampleNote?: boolean;
}

export default function CollectionManager({
  isVisible,
  onClose,
  noteId,
  onCollectionChange,
  onCollectionUpdate,
  showCreateFolder = false,
  isSampleNote = false,
}: CollectionManagerProps) {
  const {t} = useTranslation();
  const dispatch = useDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const folders = useSelector((state: RootState) => state.folders.folders);

  const [newFolderName, setNewFolderName] = useState('');
  const [noteFolderIds, setNoteFolderIds] = useState<string[]>([]);
  const [isFolderStatusLoading, setIsFolderStatusLoading] = useState(false);
  const [showCreateFolderInput, setShowCreateFolderInput] =
    useState(showCreateFolder);

  const fetchFolders = async () => {
    try {
      const {data, error} = await supabase
        .from('folders')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', {ascending: false});

      if (!error && data) {
        dispatch(setFolders(data));
      }
    } catch (error) {
      console.error('Error fetching folders:', error);
    }
  };

  const fetchNoteFolders = async () => {
    if (!noteId || isSampleNote) {
      setIsFolderStatusLoading(false);
      return;
    }

    setIsFolderStatusLoading(true);
    try {
      const {data, error} = await supabase
        .from('folder_notes')
        .select('folder_id')
        .eq('note_id', noteId);

      if (!error && data) {
        const folderIds = data.map(item => item.folder_id);
        setNoteFolderIds(folderIds);
        onCollectionChange?.(folderIds);
      }
    } catch (error) {
      console.error('Error fetching note folders:', error);
    } finally {
      setIsFolderStatusLoading(false);
    }
  };

  const handleAddToFolder = async (folderId: string) => {
    if (isSampleNote) {
      onClose();
      return;
    }

    try {
      await supabase.from('folder_notes').insert({
        folder_id: folderId,
        note_id: noteId,
      });

      await fetchNoteFolders();
      onCollectionUpdate?.();
      onClose();
    } catch (error) {
      console.error('Error adding note to folder:', error);
    }
  };

  const handleRemoveFromFolder = async (folderId: string) => {
    if (isSampleNote) {
      onClose();
      return;
    }

    try {
      await supabase
        .from('folder_notes')
        .delete()
        .eq('note_id', noteId)
        .eq('folder_id', folderId);

      await fetchNoteFolders();
      onCollectionUpdate?.();
      onClose();
    } catch (error) {
      console.error('Error removing note from folder:', error);
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) {
      return;
    }

    try {
      const {data, error} = await supabase
        .from('folders')
        .insert({
          name: newFolderName.trim(),
          user_id: user?.id,
        })
        .select()
        .single();

      if (!error && data) {
        dispatch(setFolders([...folders, data]));
        setNewFolderName('');
        setShowCreateFolderInput(false);

        // Add note to the new folder
        await handleAddToFolder(data.id);
        onCollectionUpdate?.();
      }
    } catch (error) {
      console.error('Error creating folder:', error);
    }
  };

  const handleToggleFolder = async (folderId: string) => {
    setIsFolderStatusLoading(true);
    const isInFolder = noteFolderIds.includes(folderId);

    if (isInFolder) {
      await handleRemoveFromFolder(folderId);
    } else {
      await handleAddToFolder(folderId);
    }
  };

  useEffect(() => {
    if (isVisible) {
      fetchFolders();
      fetchNoteFolders();
    }
  }, [isVisible, noteId]);

  useEffect(() => {
    if (folders.length === 0) {
      setShowCreateFolderInput(true);
    } else {
      setShowCreateFolderInput(showCreateFolder);
    }
  }, [folders.length, showCreateFolder]);

  return (
    <Modal
      isVisible={isVisible}
      onBackdropPress={onClose}
      style={styles.folderModal}
      backdropOpacity={0.3}
      avoidKeyboard={true}>
      <View style={styles.folderModalContainer}>
        <View style={styles.folderModalHeader}>
          <View style={styles.folderModalHeaderTitleContainer}>
            <Image source={SaveSmallIcon} style={styles.folderModalTitleIcon} />
            <Text style={styles.folderModalTitle}>{t('collections')}</Text>
          </View>
          <TouchableOpacity onPress={onClose}>
            <MaterialIcon name="close" size={20} color="#212636" />
          </TouchableOpacity>
        </View>

        {showCreateFolderInput && (
          <View style={styles.createFolderRow}>
            <TextInput
              style={styles.createFolderInput}
              placeholder={t('new_collection_name')}
              value={newFolderName}
              onChangeText={setNewFolderName}
              returnKeyType="done"
              onSubmitEditing={handleCreateFolder}
              placeholderTextColor="#7E8180"
            />
            <TouchableOpacity
              style={styles.createFolderButton}
              onPress={handleCreateFolder}>
              <Text style={styles.createFolderButtonText}>{t('create')}</Text>
            </TouchableOpacity>
          </View>
        )}

        <ScrollView style={styles.folderListScroll}>
          {folders.map(folder => {
            const isInFolder = noteFolderIds.includes(folder.id);
            return (
              <TouchableOpacity
                key={folder.id}
                style={[
                  styles.folderListItem,
                  isInFolder && styles.folderListItemInFolder,
                ]}
                onPress={() => handleToggleFolder(folder.id)}
                disabled={isFolderStatusLoading}>
                <MaterialIcon
                  name="bookmark"
                  size={20}
                  color={theme.colors.primary}
                  style={styles.folderListIcon}
                />
                <Text style={styles.folderListName}>{folder.name}</Text>
                {isFolderStatusLoading ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.colors.primary}
                  />
                ) : isInFolder ? (
                  <Text style={styles.checkText}>ADDED</Text>
                ) : (
                  <Image source={PlusIcon} style={styles.checkIcons} />
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  folderModal: {
    justifyContent: 'flex-end',
    margin: 0,
  },
  folderModalContainer: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 40,
  },
  folderModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 20,
    marginBottom: 16,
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
  folderModalTitle: {
    fontSize: 16,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontWeight: '600',
    color: '#212636',
    flex: 1,
  },
  createFolderRow: {
    flexDirection: 'row',
    marginTop: 10,
    marginBottom: 16,
    alignItems: 'center',
  },
  createFolderInput: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#EAEAEA',
    borderRadius: 12,
    padding: 10,
    marginRight: 8,
  },
  createFolderButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  createFolderButtonText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
  },
  folderListScroll: {
    maxHeight: 200,
  },
  folderListItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EBEAED',
  },
  folderListItemInFolder: {},
  folderListIcon: {
    marginRight: 12,
  },
  folderListName: {
    fontSize: 16,
    flex: 1,
  },
  checkIcons: {
    width: 15,
    height: 15,
  },
  checkText: {
    fontSize: 12,
    color: theme.colors.primary,
    fontFamily: FONTS.MANROPE.SEMI_BOLD,
    fontWeight: '600',
  },
});
