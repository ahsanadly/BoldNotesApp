import * as Sentry from '@sentry/react-native';
import {decode} from 'base64-arraybuffer';
import {CustomerIO} from 'customerio-reactnative';
import {Platform} from 'react-native';
import RNFS from 'react-native-fs';
import {SHARE_WEBSITE_URL} from '../constants/API_KEYS';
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
import {transcribeText} from './transcriptionGenerator';

// Types
interface ProcessingResult {
  success: boolean;
  noteId?: string;
  error?: string;
  localNote?: any;
}

interface UploadResult {
  success: boolean;
  audioPublicUrl?: string;
  error?: string;
}

interface TranscriptionResult {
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

// Upload Logic
export const uploadFileToStorage = async (
  fileUri: string,
  fileName: string,
  contentType: string,
  posthog: any,
): Promise<UploadResult> => {
  try {
    const audioData = await RNFS.readFile(fileUri, 'base64');
    const fileStats = await RNFS.stat(fileUri);
    console.log('File size before upload:', fileStats.size / 1024, 'KB');

    const {error: storageError}: any = await supabase.storage
      .from('audio-recordings')
      .upload(fileName, decode(audioData), {
        contentType: contentType,
        cacheControl: '3600',
        upsert: false,
      });

    if (storageError) {
      console.error('Storage error:', storageError);
      Sentry.captureMessage('Storage upload error', {
        level: 'error',
        tags: {
          component: 'file-upload-processor',
          action: 'upload-file',
        },
        extra: {
          error: storageError.message,
          statusCode: storageError.statusCode,
          fileSize: fileStats.size,
        },
      });

      posthog.capture('file_upload_failed', {
        error: storageError.message,
        statusCode: storageError.statusCode,
        fileSize: fileStats.size,
      });

      return {
        success: false,
        error: storageError.message,
      };
    }

    posthog.capture('file_size', {
      size_kb: fileStats.size / 1024,
    });

    const {data: publicURL} = supabase.storage
      .from('audio-recordings')
      .getPublicUrl(fileName);

    posthog.capture('file_upload_success', {
      url: publicURL.publicUrl,
    });

    return {
      success: true,
      audioPublicUrl: publicURL.publicUrl,
    };
  } catch (error: any) {
    console.error('Upload error:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'file-upload-processor',
        action: 'upload-file',
      },
    });

    return {
      success: false,
      error: error.message,
    };
  }
};

// Transcription Logic
export const processFileTranscription = async (
  audioPublicUrl: string,
): Promise<TranscriptionResult> => {
  try {
    const transcription = await transcribeText(audioPublicUrl);
    let finalTranscript = [];

    if (
      transcription &&
      transcription.utterances &&
      transcription.utterances.length > 0
    ) {
      finalTranscript = transcription.utterances.map((item: any) => {
        return {
          text: item.text,
          speaker: item.speaker,
        };
      });
    }

    const transcriptText = finalTranscript
      .map((u: any) => `Speaker ${u.speaker}: ${u.text}`)
      .join('\n\n');

    return {
      success: true,
      transcript: finalTranscript,
      transcriptText,
    };
  } catch (error: any) {
    console.error('Transcription error:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'file-upload-processor',
        action: 'transcribe-file',
      },
    });

    return {
      success: false,
      error: error.message,
    };
  }
};

// Summary Logic
export const processFileSummary = async (
  transcriptText: string,
  notesLanguage: string,
  customVocabulary?: string,
  meetingDescription?: string,
  recordingType?: string,
): Promise<SummaryResult> => {
  try {
    const summary = await generateSummary(
      transcriptText,
      notesLanguage,
      customVocabulary,
      meetingDescription,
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
        component: 'file-upload-processor',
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
export const saveFileNoteToDatabase = async (
  session: any,
  title: string,
  summary: string,
  audioPublicUrl: string,
  duration: number,
  transcript: any[],
  generateShareUrls: boolean = true,
  meetingId?: string, // Google Calendar event ID
): Promise<DatabaseResult> => {
  try {
    const {data: noteData, error: dbError} = await supabase
      .from('notes')
      .insert({
        user_id: session?.user.id,
        title: title,
        text: '',
        summary: summary,
        audio_url: audioPublicUrl,
        duration: duration,
        transcript: transcript,
        public_note: generateShareUrls,
        meeting_id: meetingId, // Save meeting ID to database
      })
      .select()
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
      Sentry.captureException(dbError, {
        tags: {
          component: 'file-upload-processor',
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
        component: 'file-upload-processor',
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
export const trackFileNoteCreation = async (
  session: any,
  noteData: any,
  posthog: any,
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

    posthog.capture('note_created_from_upload', {
      note_id: noteData.id,
      note_title: noteData.title,
      has_audio: !!noteData.audio_url,
    });
  } catch (error) {
    console.error('Analytics error:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'file-upload-processor',
        action: 'track-analytics',
      },
    });
  }
};

// Local Save Logic
export const saveFileNoteLocally = async (
  noteId: string,
  localAudioPath: string,
  localTitle: string,
  localSummary: string,
  localTranscriptionData: any[],
  duration: number,
): Promise<any> => {
  try {
    const localNote = {
      id: noteId,
      title: localTitle,
      text: '',
      summary: localSummary,
      audio_url: localAudioPath,
      created_at: new Date().toISOString(),
      duration: duration,
      transcript: localTranscriptionData,
      public_note: false,
      isLocal: true,
    };

    return localNote;
  } catch (error: any) {
    console.error('Local save error:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'file-upload-processor',
        action: 'save-local-note',
      },
    });
    throw error;
  }
};

// Main Processing Function
export const processFileUpload = async ({
  fileUri,
  fileName,
  contentType,
  user,
  duration,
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
  customTitle,
  customVocabulary,
  meetingDescription,
  recordingType,
}: {
  fileUri: string;
  fileName: string;
  contentType: string;
  user: any;
  duration: number;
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
  customTitle?: string;
  customVocabulary?: string;
  meetingDescription?: string;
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

  let localAudioPath = fileUri;
  let localSummary = '';
  let localTitle = '';
  let localTranscriptionData: any[] = [];

  // Wrap the entire processing in background session
  return runWithBackgroundSession(async () => {
    console.log('🚀 Starting processFileUpload function');
    try {
      // Check authentication
      const session = await checkAuthStatus();
      if (!session) {
        console.error('No valid session found');
        Sentry.captureMessage('No valid session found during file upload', {
          level: 'error',
          tags: {
            component: 'file-upload-processor',
            action: 'check-auth-status',
          },
        });
        throw new Error('Authentication required');
      }

      console.log('📊 Setting processing progress to 50%');
      setProcessingProgress(50);

      // Upload file to storage
      const uploadResult = await uploadFileToStorage(
        fileUri,
        fileName,
        contentType,
        posthog,
      );
      if (!uploadResult.success) {
        throw new Error(uploadResult.error);
      }

      console.log('📊 Setting processing progress to 65%');
      setProcessingProgress(65);
      updateProcessingStep(1);
      updateProcessingNoteInRedux(65, 1);
      if (Platform.OS === 'ios' && isLiveActivityEnabled) {
        try {
          NativeAudioSession.updateLiveActivityProcessing(
            'Creating Transcript',
            25,
          );
        } catch (error) {
          console.error('Error updating Live Activity for processing:', error);
        }
      }

      // Process transcription
      const transcriptionResult = await processFileTranscription(
        uploadResult.audioPublicUrl!,
      );
      if (!transcriptionResult.success) {
        throw new Error(transcriptionResult.error);
      }
      localTranscriptionData = transcriptionResult.transcript!;

      console.log('📊 Setting processing progress to 75%');
      setProcessingProgress(75);
      updateProcessingStep(2);
      updateProcessingNoteInRedux(75, 2);
      if (Platform.OS === 'ios' && isLiveActivityEnabled) {
        try {
          NativeAudioSession.updateLiveActivityProcessing(
            'Creating Summary',
            50,
          );
        } catch (error) {
          console.error('Error updating Live Activity for processing:', error);
        }
      }

      // Process summary
      const summaryResult = await processFileSummary(
        transcriptionResult.transcriptText!,
        notesLanguage,
        customVocabulary,
        meetingDescription,
        recordingType,
      );
      if (!summaryResult.success) {
        throw new Error(summaryResult.error);
      }
      localSummary = summaryResult.summary!;
      localTitle = customTitle || summaryResult.title!;

      console.log('📊 Setting processing progress to 85%');
      setProcessingProgress(85);
      updateProcessingStep(3);
      updateProcessingNoteInRedux(85, 3);

      if (Platform.OS === 'ios' && isLiveActivityEnabled) {
        try {
          NativeAudioSession.updateLiveActivityProcessing('Saving Note', 75);
        } catch (error) {
          console.error('Error updating Live Activity for processing:', error);
        }
      }

      // Save to database
      const dbResult = await saveFileNoteToDatabase(
        session,
        localTitle,
        localSummary,
        uploadResult.audioPublicUrl!,
        duration,
        localTranscriptionData,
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
          audio_url: uploadResult.audioPublicUrl,
          created_at: dbResult.noteData!.created_at,
          duration: duration,
          transcript: localTranscriptionData,
          public_note: dbResult.noteData!.public_note,
        }),
      );

      // Track analytics
      await trackFileNoteCreation(session, dbResult.noteData!, posthog);

      console.log(
        '✅ Processing completed successfully, setting progress to 100%',
      );
      setProcessingProgress(100);
      updateProcessingNoteInRedux(100, 3);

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
      console.log('🏁 processFileUpload function completed successfully');
      return {
        success: true,
        noteId: dbResult.noteData!.id,
      };
    } catch (error: any) {
      console.error('❌ Processing error:', error);
      console.error('❌ Error stack:', error.stack);

      Sentry.captureException(error, {
        tags: {
          component: 'file-upload-processor',
          action: 'process-file-upload',
        },
        extra: {
          fileDuration: duration,
          hasTranscript: localTranscriptionData.length > 0,
        },
      });

      try {
        // Save locally as fallback
        const localNote = await saveFileNoteLocally(
          noteId,
          localAudioPath,
          localTitle,
          localSummary,
          localTranscriptionData,
          duration,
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
            component: 'file-upload-processor',
            action: 'save-local-file',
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
