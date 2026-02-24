import {ASSEMBLY_AI_KEY} from '../constants/API_KEYS';
import * as Sentry from '@sentry/react-native';

export const transcribeText = async (audioURL?: string): Promise<any> => {
  try {
    if (!audioURL) {
      throw new Error('Audio URL is required');
    }
    const res = await fetch('https://api.assemblyai.com/v2/transcript', {
      method: 'POST',
      headers: {
        authorization: ASSEMBLY_AI_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        audio_url: audioURL,
        speaker_labels: true,
        speech_models: ['universal-3-pro'],
      }),
    });

    const response = await res.json();

    return pollTranscript(response.id);
  } catch (error) {
    console.error('Error initiating transcription:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'transcription-initiation',
      },
      extra: {
        audioURL,
      },
    });
    throw error;
  }
};

export const getTranscriptionStatus = async (transcriptId: string) => {
  try {
    const res = await fetch(
      `https://api.assemblyai.com/v2/transcript/${transcriptId}`,
      {
        headers: {
          authorization: ASSEMBLY_AI_KEY,
        },
      },
    );

    const data = await res.json();
    console.log('🔍 Transcription status response:', data);
    return data;
  } catch (error) {
    console.error('Error getting transcription status:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'transcription-status',
      },
      extra: {
        transcriptId,
      },
    });
    throw error;
  }
};

const pollTranscript = (transcriptId: string): Promise<any> => {
  return new Promise((resolve, reject) => {
    const interval = setInterval(async () => {
      try {
        const data = await getTranscriptionStatus(transcriptId);
        if (data.status === 'completed') {
          clearInterval(interval);
          resolve(data);
        } else if (data.status === 'error') {
          clearInterval(interval);
          console.error('❌ Error:', data.error);
          Sentry.captureMessage(`Transcription error: ${data.error}`, {
            level: 'error',
            tags: {
              component: 'transcription-polling',
              status: 'error',
            },
            extra: {
              transcriptId,
              errorDetails: data.error,
            },
          });
          reject(new Error(data.error));
        } else {
          console.log('⏳ Still processing...');
        }
      } catch (error) {
        clearInterval(interval);
        Sentry.captureException(error, {
          tags: {
            component: 'transcription-polling',
          },
          extra: {
            transcriptId,
          },
        });
        reject(error);
      }
    }, 7000);
  });
};
