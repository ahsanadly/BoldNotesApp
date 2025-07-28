import { useState, useCallback } from 'react';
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
      const { data, error } = await supabase
        .from('folder_notes')
        .select('folder_id')
        .eq('note_id', noteId);

      if (!error && data) {
        const folderIds = data.map(item => item.folder_id);
        setNoteFolderIds(folderIds);
      }
    } catch (error) {
      console.error('Error fetching note folders:', error);
    } finally {
      setIsFolderStatusLoading(false);
    }
  }, [noteId, isSampleNote]);

  const openCollectionModal = useCallback(() => {
    setShowCollectionModal(true);
  }, []);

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