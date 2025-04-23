import {supabase} from './supabase';

export const checkNoteCount = async (userId: string) => {
  const {data, error} = await supabase
    .from('user_note_counts')
    .select('note_count')
    .eq('user_id', userId)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Failed to check note count', error);
    throw error;
  }
  return data?.note_count ?? 0;
  // const count = data?.note_count ?? 0;
  // if (count >= 3) {
  //   throw new Error('Note limit reached for free users');
  // }
};

export const incrementNoteCount = async (userId: string) => {
  const {error} = await supabase.rpc('increment_note_count', {uid: userId});

  if (error) {
    console.error('Failed to increment note count', error);
    throw error;
  }
};
