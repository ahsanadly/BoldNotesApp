import {useEffect, useState} from 'react';
import {useSelector} from 'react-redux';
import {fetchNotesWithMeetingId} from '../lib/supabase';
import {RootState} from '../store';
import {Note} from '../store/slices/notesSlice';

export const useNotes = () => {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const user = useSelector((state: RootState) => state.auth.user);

  const fetchNotes = async () => {
    if (!user?.id) return;

    try {
      setLoading(true);
      setError(null);
      const fetchedNotes = await fetchNotesWithMeetingId(user.id);
      setNotes(fetchedNotes);
    } catch (err: any) {
      setError(err.message);
      console.error('Error fetching notes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotes();
  }, [user?.id]);

  return {
    notes,
    loading,
    error,
    refetch: fetchNotes,
  };
};
