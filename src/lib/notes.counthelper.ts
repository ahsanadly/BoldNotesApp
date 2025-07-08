import {supabase} from './supabase';
import {SUPPORTED_LANGUAGES} from '../constants/languages';

export const checkNoteCount = async (userId: string) => {
  try {
    const {data, error} = await supabase
      .from('user_note_counts')
      .select('note_count')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.error('Failed to check note count', error);
      throw error;
    }

    return data?.note_count ?? 0;
  } catch (error) {
    console.log('Failed to check note count', error);
    throw error;
  }
};

export const incrementNoteCount = async (userId: string) => {
  const {error} = await supabase.rpc('increment_note_count', {uid: userId});

  if (error) {
    console.error('Failed to increment note count', error);
    throw error;
  }
};

export const getCurrentLanguageName = (code: string) => {
  const languageName = Object.entries(SUPPORTED_LANGUAGES).find(
    ([_, langCode]) => langCode === code,
  )?.[0];
  return languageName || 'Auto Detect';
};
