import * as Sentry from '@sentry/react-native';
import {CustomerIO} from 'customerio-reactnative';
import {Platform} from 'react-native';
import {SHARE_WEBSITE_URL, YOUTUBE_API_KEY} from '../constants/API_KEYS';
import {checkNoteCount, incrementNoteCount} from '../lib/notes.counthelper';
import {
  checkAuthStatus,
  sendNoteEmailWithLoops,
  supabase,
} from '../lib/supabase';
import {runWithBackgroundSession} from '../native/NativeAudioSession';
import {
  removeProcessingNote,
  updateProcessingNote,
} from '../store/slices/notesSlice';
import {generateSummary} from './generateGeminiSummary';
import {generateUUID} from './idGenerator';

// Types
interface ProcessingResult {
  success: boolean;
  noteId?: string;
  error?: string;
  localNote?: any;
}

interface TranscriptResult {
  success: boolean;
  transcript?: any[];
  transcriptText?: string;
  error?: string;
}

interface SummaryResult {
  success: boolean;
  summary?: string;
  title?: string;
  error?: string;
}

interface DatabaseResult {
  success: boolean;
  noteData?: any;
  error?: string;
}

// Extract video ID from YouTube URL
export const extractVideoId = (url: string) => {
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
};

// Fetch YouTube transcript
export const fetchYoutubeTranscript = async (
  videoId: string,
): Promise<TranscriptResult> => {
  try {
    const response = await fetch(
      `https://api.supadata.ai/v1/youtube/transcript?videoId=${videoId}`,
      {
        headers: {
          'X-API-Key': YOUTUBE_API_KEY,
        },
      },
    );

    if (!response.ok) {
      throw new Error('Failed to fetch transcript');
    }

    const data = await response.json();

    if (!data.content) {
      return {
        success: false,
        error: 'No transcript available for this video',
      };
    }

    // Format transcript text
    const transcriptText = data.content
      .map((item: any) => item.text)
      .join('\n\n');

    // Format transcript for storage
    const formattedTranscript = data.content.map((item: any) => ({
      text: item.text,
      speaker: 'Speaker 1',
      offset: item.offset,
      duration: item.duration,
    }));

    return {
      success: true,
      transcript: formattedTranscript,
      transcriptText,
    };
  } catch (error: any) {
    console.error('Error fetching transcript:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'youtube-processor',
        action: 'fetch-transcript',
      },
    });

    return {
      success: false,
      error: error.message,
    };
  }
};

// Summary Logic
export const processYoutubeSummary = async (
  transcriptText: string,
  notesLanguage: string,
  customVocabulary?: string,
  recordingType?: string,
): Promise<SummaryResult> => {
  try {
    const summary = await generateSummary(
      transcriptText,
      notesLanguage,
      customVocabulary,
      undefined,
      recordingType,
    );

    return {
      success: true,
      summary: summary?.markdown,
      title: summary?.heading,
    };
  } catch (error: any) {
    console.error('Summary error:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'youtube-processor',
        action: 'generate-summary',
      },
    });

    return {
      success: false,
      error: error.message,
    };
  }
};

// Database Logic
export const saveYoutubeNoteToDatabase = async (
  session: any,
  title: string,
  summary: string,
  transcript: any[],
  youtubeUrl: string,
  generateShareUrls: boolean = true,
): Promise<DatabaseResult> => {
  try {
    const {data: noteData, error: dbError} = await supabase
      .from('notes')
      .insert({
        user_id: session?.user.id,
        title: title,
        text: '',
        summary: summary,
        duration: 0,
        transcript: transcript,
        youtube_url: youtubeUrl,
        public_note: generateShareUrls,
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
      Sentry.captureException(dbError, {
        tags: {
          component: 'youtube-processor',
          action: 'save-note',
        },
      });
      throw dbError;
    }

    return {
      success: true,
      noteData,
    };
  } catch (error: any) {
    console.error('Database save error:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'youtube-processor',
        action: 'save-note',
      },
    });

    return {
      success: false,
      error: error.message,
    };
  }
};

// Analytics Logic
export const trackYoutubeNoteCreation = async (
  session: any,
  noteData: any,
  posthog: any,
  videoId: string,
): Promise<void> => {
  try {
    const noteCount = await checkNoteCount(session?.user.id);
    CustomerIO.track('recording_added', {
      recording_count: noteCount ? noteCount + 1 : 1,
      id: noteData.id,
    });
    CustomerIO.identify({
      userId: session?.user.id,
      traits: {
        recording_count: noteCount ? noteCount + 1 : 1,
      },
    });
    posthog.identify(session?.user.id, {
      recording_count: noteCount ? noteCount + 1 : 1,
    });
    await incrementNoteCount(session?.user.id);

    posthog.capture('note_created_from_youtube', {
      note_id: noteData.id,
      note_title: noteData.title,
      video_id: videoId,
    });
  } catch (error) {
    console.error('Analytics error:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'youtube-processor',
        action: 'track-analytics',
      },
    });
  }
};

// Local Save Logic
export const saveYoutubeNoteLocally = async (
  noteId: string,
  localTitle: string,
  localSummary: string,
  localTranscriptionData: any[],
  youtubeUrl: string,
): Promise<any> => {
  try {
    const localNote = {
      id: noteId,
      title: localTitle,
      text: '',
      summary: localSummary,
      created_at: new Date().toISOString(),
      duration: 0,
      transcript: localTranscriptionData,
      youtube_url: youtubeUrl,
      public_note: false,
      isLocal: true,
    };

    return localNote;
  } catch (error: any) {
    console.error('Local save error:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'youtube-processor',
        action: 'save-local-note',
      },
    });
    throw error;
  }
};

// Main Processing Function
export const processYoutubeVideo = async ({
  youtubeUrl,
  videoId,
  user,
  notesLanguage,
  email,
  name,
  posthog,
  dispatch,
  addNote,
  addLocalNote,
  updateProcessingStep,
  setProcessingProgress,
  NativeAudioSession,
  isLiveActivityEnabled,
  processingNoteId,
  generateShareUrls,
  customVocabulary,
  recordingType,
}: {
  youtubeUrl: string;
  videoId: string;
  user: any;
  notesLanguage: string;
  email: string;
  name: string;
  posthog: any;
  dispatch: any;
  addNote: any;
  addLocalNote: any;
  updateProcessingStep: (step: number) => void;
  setProcessingProgress: (progress: number) => void;
  NativeAudioSession: any;
  isLiveActivityEnabled: boolean;
  processingNoteId?: string;
  generateShareUrls: boolean;
  customVocabulary?: string;
  recordingType?: string;
}): Promise<ProcessingResult> => {
  const noteId = generateUUID();

  // Helper function to update processing note in Redux
  const updateProcessingNoteInRedux = (progress: number, stepIndex: number) => {
    if (processingNoteId && dispatch) {
      dispatch(
        updateProcessingNote({
          id: processingNoteId,
          updates: {
            progress,
            currentStep: stepIndex,
          },
        }),
      );
    }
  };

  let localTitle = '';
  let localSummary = '';
  let localTranscriptionData: any[] = [];

  // Wrap the entire processing in background session
  return runWithBackgroundSession(async () => {
    console.log('🚀 Starting processYoutubeVideo function');
    try {
      // Check authentication
      const session = await checkAuthStatus();
      if (!session) {
        console.error('No valid session found');
        Sentry.captureMessage(
          'No valid session found during YouTube processing',
          {
            level: 'error',
            tags: {
              component: 'youtube-processor',
              action: 'check-auth-status',
            },
          },
        );
        throw new Error('Authentication required');
      }

      console.log('📊 Setting processing progress to 30%');
      setProcessingProgress(30);

      // Fetch transcript
      const transcriptResult = await fetchYoutubeTranscript(videoId);
      if (!transcriptResult.success) {
        throw new Error(transcriptResult.error);
      }
      localTranscriptionData = transcriptResult.transcript!;

      console.log('📊 Setting processing progress to 60%');
      setProcessingProgress(60);
      updateProcessingStep(1);
      updateProcessingNoteInRedux(60, 1);
      if (Platform.OS === 'ios' && isLiveActivityEnabled) {
        try {
          NativeAudioSession.updateLiveActivityProcessing(
            'Creating Summary',
            25,
          );
        } catch (error) {
          console.error('Error updating Live Activity for processing:', error);
        }
      }

      // Process summary
      const summaryResult = await processYoutubeSummary(
        transcriptResult.transcriptText!,
        notesLanguage,
        customVocabulary,
        recordingType,
      );
      if (!summaryResult.success) {
        throw new Error(summaryResult.error);
      }
      localSummary = summaryResult.summary!;
      localTitle = summaryResult.title!;

      console.log('📊 Setting processing progress to 80%');
      setProcessingProgress(80);
      updateProcessingStep(2);
      updateProcessingNoteInRedux(80, 2);

      if (Platform.OS === 'ios' && isLiveActivityEnabled) {
        try {
          NativeAudioSession.updateLiveActivityProcessing('Saving Note', 50);
        } catch (error) {
          console.error('Error updating Live Activity for processing:', error);
        }
      }

      // Save to database
      const dbResult = await saveYoutubeNoteToDatabase(
        session,
        localTitle,
        localSummary,
        localTranscriptionData,
        youtubeUrl,
        generateShareUrls,
      );
      if (!dbResult.success) {
        throw new Error(dbResult.error);
      }

      // Send email
      await sendNoteEmailWithLoops(
        email,
        SHARE_WEBSITE_URL + dbResult.noteData!.id,
        name,
        localTitle,
        localSummary,
      );

      // Dispatch to Redux
      dispatch(
        addNote({
          id: dbResult.noteData!.id,
          title: localTitle,
          text: '',
          summary: localSummary,
          created_at: dbResult.noteData!.created_at,
          duration: 0,
          transcript: localTranscriptionData,
          youtube_url: youtubeUrl,
          public_note: dbResult.noteData!.public_note,
        }),
      );

      // Track analytics
      await trackYoutubeNoteCreation(
        session,
        dbResult.noteData!,
        posthog,
        videoId,
      );

      console.log(
        '✅ Processing completed successfully, setting progress to 100%',
      );
      setProcessingProgress(100);
      updateProcessingNoteInRedux(100, 2);

      // Show processing complete notification
      const notificationService = (await import('../lib/notificationService'))
        .default;
      await notificationService.showProcessingCompleteNotification(
        localTitle,
        dbResult.noteData!.id,
      );

      // Remove processing note from Redux when processing completes successfully
      if (processingNoteId && dispatch) {
        dispatch(removeProcessingNote(processingNoteId));
      }

      console.log(
        '✅ Returning success result with noteId:',
        dbResult.noteData!.id,
      );
      console.log('🏁 processYoutubeVideo function completed successfully');
      return {
        success: true,
        noteId: dbResult.noteData!.id,
      };
    } catch (error: any) {
      console.error('❌ Processing error:', error);
      console.error('❌ Error stack:', error.stack);

      Sentry.captureException(error, {
        tags: {
          component: 'youtube-processor',
          action: 'process-youtube-video',
        },
        extra: {
          videoId,
          hasTranscript: localTranscriptionData.length > 0,
        },
      });

      try {
        // Save locally as fallback
        const localNote = await saveYoutubeNoteLocally(
          noteId,
          localTitle,
          localSummary,
          localTranscriptionData,
          youtubeUrl,
        );

        dispatch(addLocalNote(localNote));

        posthog.capture('note_saved_locally', {
          note_id: noteId,
          error_type: error?.message,
        });

        // Remove processing note from Redux when processing fails
        if (processingNoteId && dispatch) {
          dispatch(removeProcessingNote(processingNoteId));
        }

        return {
          success: false,
          noteId,
          error: error.message,
          localNote,
        };
      } catch (localSaveError: any) {
        console.error('Error saving locally:', localSaveError);
        Sentry.captureException(localSaveError, {
          tags: {
            component: 'youtube-processor',
            action: 'save-local-youtube',
          },
        });

        // Remove processing note from Redux when processing fails completely
        if (processingNoteId && dispatch) {
          dispatch(removeProcessingNote(processingNoteId));
        }

        return {
          success: false,
          error: localSaveError.message,
        };
      }
    }
  });
};
