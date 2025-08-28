import * as Sentry from '@sentry/react-native';
import {decode} from 'base64-arraybuffer';
import {Alert} from 'react-native';
import RNFS from 'react-native-fs';
import {incrementNoteCount} from '../lib/notes.counthelper';
import {supabase} from '../lib/supabase';
import {removeLocalNote} from '../store/slices/localNotesSlice';
import {addNote} from '../store/slices/notesSlice';
import {generateSummary} from '../utils/generateGeminiSummary';
import {transcribeText} from '../utils/transcriptionGenerator';

// --- Helper Functions ---

async function getSessionOrThrow() {
  const session = await supabase.auth.getSession();
  if (!session?.data?.session) {
    throw new Error('Authentication required');
  }
  return session.data.session;
}

async function checkAudioFileExistsOrThrow(audioPath: string) {
  const audioExists = await RNFS.exists(audioPath);
  if (!audioExists) {
    throw new Error('Audio file not found');
  }
}

async function uploadAudioFileOrThrow(
  userId: string,
  noteId: string,
  audioPath: string,
) {
  const audioData = await RNFS.readFile(audioPath, 'base64');
  const fileName = `${userId}/${noteId}.m4a`;

  const {error: storageError} = await supabase.storage
    .from('audio-recordings')
    .upload(fileName, decode(audioData), {
      contentType: 'audio/m4a',
      cacheControl: '3600',
      upsert: false,
    });

  if (storageError) {
    if (storageError.statusCode === '409') {
      return fileName;
    }
    throw storageError;
  }
  return fileName;
}

function getAudioPublicUrl(fileName: string) {
  const {data: publicURL} = supabase.storage
    .from('audio-recordings')
    .getPublicUrl(fileName);

  return publicURL.publicUrl;
}

async function generateTranscriptAndSummaryIfNeeded(
  localNote: any,
  audioPublicUrl: string,
  notesLanguage: any,
) {
  let finalTranscript = localNote.transcript || [];
  let summary = localNote.summary || '';
  let title = localNote.title || 'Untitled Note';

  if (!localNote.transcript || localNote.transcript.length === 0) {
    try {
      const transcription = await transcribeText(audioPublicUrl);
      if (
        transcription &&
        transcription.utterances &&
        transcription.utterances.length > 0
      ) {
        finalTranscript = transcription.utterances.map((item: any) => ({
          text: item.text,
          speaker: item.speaker,
        }));

        const transcriptText = finalTranscript
          .map((u: any) => `Speaker ${u.speaker}: ${u.text}`)
          .join('\n\n');

        if (!localNote.summary) {
          try {
            const summaryResult = await generateSummary(
              transcriptText,
              notesLanguage,
              undefined,
              undefined,
              'general',
            );
            summary = summaryResult?.markdown || '';
            title =
              summaryResult?.heading || localNote.title || 'Untitled Note';
          } catch (summaryError) {
            console.error('Error generating summary:', summaryError);
            Sentry.captureException(summaryError, {
              tags: {
                component: 'notes-list',
                action: 'generate-summary',
              },
            });
          }
        }
      }
    } catch (transcriptionError) {
      console.error('Error generating transcription:', transcriptionError);
      Sentry.captureException(transcriptionError, {
        tags: {
          component: 'notes-list',
          action: 'generate-transcription',
        },
      });
    }
  }

  return {finalTranscript, summary, title};
}

async function insertNoteOrThrow(
  session: any,
  localNote: any,
  title: string,
  summary: string,
  audioPublicUrl: string,
  finalTranscript: any,
  generateShareUrls: boolean = true,
) {
  const {data: noteData, error: dbError} = await supabase
    .from('notes')
    .insert({
      user_id: session.user.id,
      title: title,
      text: localNote.text || '',
      summary: summary,
      audio_url: audioPublicUrl,
      duration: localNote.duration || 0,
      transcript: finalTranscript,
      public_note: generateShareUrls,
    })
    .select()
    .single();

  if (dbError) {
    throw dbError;
  }
  return noteData;
}

// --- Main Orchestrator ---

export async function handleResyncNote({
  localNote,
  user,
  dispatch,
  posthog,
  notesLanguage,
  fetchNotes,
  fetchTotalRecordingsCount,
  setResyncingNoteId,
  generateShareUrls,
}: {
  localNote: any;
  user: any;
  dispatch: any;
  posthog: any;
  notesLanguage: any;
  fetchNotes: () => void;
  fetchTotalRecordingsCount: () => void;
  setResyncingNoteId: (id: string | null) => void;
  generateShareUrls: boolean;
}) {
  try {
    setResyncingNoteId(localNote.id);

    Sentry.addBreadcrumb({
      category: 'notes',
      message: 'Note resync initiated',
      level: 'info',
      data: {noteId: localNote.id},
    });

    posthog.capture('note_resync_attempt', {
      note_id: localNote.id,
    });

    const session = await getSessionOrThrow();

    await checkAudioFileExistsOrThrow(localNote.audio_path);

    const fileName = await uploadAudioFileOrThrow(
      user?.id,
      localNote.id,
      localNote.audio_path,
    );

    const audioPublicUrl = getAudioPublicUrl(fileName);

    const {finalTranscript, summary, title} =
      await generateTranscriptAndSummaryIfNeeded(
        localNote,
        audioPublicUrl,
        notesLanguage,
      );

    const noteData = await insertNoteOrThrow(
      session,
      localNote,
      title,
      summary,
      audioPublicUrl,
      finalTranscript,
      generateShareUrls,
    );

    await incrementNoteCount(session.user.id);

    dispatch(
      addNote({
        id: noteData.id,
        title: noteData.title,
        text: noteData.text,
        audio_url: audioPublicUrl,
        created_at: noteData.created_at,
        duration: noteData.duration,
        summary: noteData.summary,
        transcript: finalTranscript,
        folder_name: undefined,
        public_note: noteData.public_note,
      }),
    );

    dispatch(removeLocalNote(localNote.id));

    posthog.capture('note_resync_success', {
      note_id: localNote.id,
      new_note_id: noteData.id,
    });

    Alert.alert(
      'Success',
      'Your note has been successfully synced to the cloud.',
      [{text: 'OK'}],
    );

    fetchNotes();
    fetchTotalRecordingsCount();
  } catch (error: any) {
    if (error?.message === 'Audio file not found') {
      dispatch(removeLocalNote(localNote.id));
      Alert.alert(
        'Note Removed',
        'There was an issue with the audio file of your note, it has been removed from your device.',
        [{text: 'OK'}],
      );
      return;
    }
    Alert.alert(
      'Connection is Unstable',
      "Don't worry your recording is saved. We will try and sync it again later.",
      [{text: 'OK'}],
    );
  } finally {
    setResyncingNoteId(null);
  }
}

export const reSummarizeNote = async (
  note: any,
  notesLanguage: string,
  customVocabulary: string,
  defaultMeetingDescription: string,
  supabase: any,
  dispatch: any,
  setNotes: any,
  notes: any[],
) => {
  try {
    // Get transcript text from current note
    let transcriptText = '';

    if (note.transcript && note.transcript.length > 0) {
      // Use structured transcript
      transcriptText = note.transcript
        .map(
          (seg: any) => `${seg.speaker ? seg.speaker + ': ' : ''}${seg.text}`,
        )
        .join('\n');
    } else if (note.text) {
      // Use plain text transcript
      transcriptText = note.text;
    } else {
      throw new Error('No transcript available for re-summarization');
    }

    // Generate new summary with current settings
    const summaryResult = await generateSummary(
      transcriptText,
      notesLanguage,
      customVocabulary,
      defaultMeetingDescription,
      'general',
    );

    if (summaryResult.markdown === 'Error') {
      throw new Error('Failed to generate summary');
    }

    // Update the note in Supabase
    const {error: updateError} = await supabase
      .from('notes')
      .update({
        summary: summaryResult.markdown,
        title: summaryResult.heading || note.title,
      })
      .eq('id', note.id);

    if (updateError) throw updateError;

    // Update local state
    const updatedNote = {
      ...note,
      summary: summaryResult.markdown,
      title: summaryResult.heading || note.title,
    };

    // Update notes in Redux store
    const updatedNotes = notes.map(n => (n.id === note.id ? updatedNote : n));
    dispatch(setNotes(updatedNotes));

    return {
      success: true,
      updatedNote,
    };
  } catch (error) {
    console.error('Error re-summarizing note:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'resync-note',
        action: 're-summarize-note',
      },
      extra: {
        noteId: note.id,
      },
    });

    return {
      success: false,
      error: error.message || 'Failed to re-summarize note',
    };
  }
};
