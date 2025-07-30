import { useState, useCallback, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { RootState } from '../store';
import { supabase } from '../lib/supabase';

interface UseCollectionManagerProps {
  noteId: string;
  isSampleNote?: boolean;
}

export const useCollectionManager = ({ noteId, isSampleNote = false }: UseCollectionManagerProps) => {
  const [showCollectionModal, setShowCollectionModal] = useState(false);
  const [noteFolderIds, setNoteFolderIds] = useState<string[]>([]);
  const [isFolderStatusLoading, setIsFolderStatusLoading] = useState(false);
  const user = useSelector((state: RootState) => state.auth.user);

  const fetchNoteFolders = useCallback(async () => {
    if (!noteId || isSampleNote) {
      setIsFolderStatusLoading(false);
      return;
    }

    setIsFolderStatusLoading(true);
    try {
      console.log('useCollectionManager: Fetching folders from database for noteId:', noteId);
      const { data, error } = await supabase
        .from('folder_notes')
        .select('folder_id')
        .eq('note_id', noteId);

      if (!error && data) {
        const folderIds = data.map(item => item.folder_id);
        console.log('useCollectionManager: Found folder IDs:', folderIds);
        setNoteFolderIds(folderIds);
      } else {
        console.log('useCollectionManager: No folders found or error:', error);
      }
    } catch (error) {
      console.error('Error fetching note folders:', error);
    } finally {
      setIsFolderStatusLoading(false);
    }
  }, [noteId, isSampleNote]);

  // Automatically fetch note folders when noteId changes
  useEffect(() => {
    if (noteId && !isSampleNote) {
      console.log('useCollectionManager: Fetching folders for noteId:', noteId);
      fetchNoteFolders();
    }
  }, [noteId, isSampleNote, fetchNoteFolders]);

  const openCollectionModal = useCallback(() => {
    console.log('useCollectionManager: Opening modal, noteFolderIds:', noteFolderIds);
    setShowCollectionModal(true);
  }, [noteFolderIds]);

  const closeCollectionModal = useCallback(() => {
    setShowCollectionModal(false);
  }, []);

  const handleCollectionChange = useCallback((folderIds: string[]) => {
    setNoteFolderIds(folderIds);
  }, []);

  return {
    showCollectionModal,
    noteFolderIds,
    isFolderStatusLoading,
    openCollectionModal,
    closeCollectionModal,
    handleCollectionChange,
    fetchNoteFolders,
  };
};