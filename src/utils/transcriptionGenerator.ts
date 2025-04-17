import {ASSEMBLY_AI_KEY} from '../constants/API_KEYS';

export const transcribeText = async (audioURL: string): Promise<any> => {
  const res = await fetch('https://api.assemblyai.com/v2/transcript', {
    method: 'POST',
    headers: {
      authorization: ASSEMBLY_AI_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      audio_url: audioURL,
      speaker_labels: true,
    }),
  });
  const response = await res.json();
  return pollTranscript(response.id);
};

export const getTranscriptionStatus = async (transcriptId: string) => {
  const res = await fetch(
    `https://api.assemblyai.com/v2/transcript/${transcriptId}`,
    {
      headers: {
        authorization: ASSEMBLY_AI_KEY,
      },
    },
  );

  const data = await res.json();
  return data;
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
          reject(new Error(data.error));
        } else {
          console.log('⏳ Still processing...');
        }
      } catch (error) {
        clearInterval(interval);
        reject(error);
      }
    }, 7000);
  });
};
