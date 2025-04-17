import {COHERE_API_KEY} from '../constants/API_KEYS';

export const summarizeTextCohere = async (
  text: string,
  targetLanguage: string = 'en-US',
  transcriptText: string,
): Promise<{heading: string; markdown: string}> => {
  const languageCode = targetLanguage.split('-')[0]; // Extract language code (e.g., 'en' from 'en-US')

  const res = await fetch('https://api.cohere.ai/v1/chat', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${COHERE_API_KEY}`,
      'Content-Type': 'application/json',
      'Cohere-Version': '2022-12-06',
    },
    body: JSON.stringify({
      message: `
        Act as an expert AI meeting assistant. You will receive a transcript and must always return a consistent, high-quality output regardless of how long or short the transcript is.

        Return your response in the following format, translated to ${languageCode}:

        TITLE: [A 3-4 word concise summary of the meeting in ${languageCode}]

        SUMMARY:
        [Markdown-formatted bullet points only — no headings or introduction]

        Guidelines for the summary:
        - Include **clear, specific points** from the transcript
        - Focus on **who did what**, **what was decided**, and **what needs to happen next**
        - Use **bold formatting** to highlight key terms (names, features, actions, or decisions)
        - Always extract the **meeting purpose**, **main topics**, and any **action items**
        - Avoid repeating the title in the summary
        - Never write explanations or quotes

        Transcript: ${transcriptText}
      `,

      model: 'command',
      temperature: 0.3,
      chat_history: [],
      prompt_truncation: 'AUTO',
      connectors: [],
      preamble_override: `You are an expert assistant that creates summaries and titles with strict formatting. Always translate your response to ${languageCode} language.`,
    }),
  });

  const data = await res.json();

  if (!data?.text) {
    console.error('Cohere API Error:', data);
    throw new Error('Failed to generate summary.');
  }

  const titleMatch = data.text.match(/TITLE:\s*(.*?)(?=\n\s*SUMMARY:|$)/s);
  const summaryMatch = data.text.match(/SUMMARY:\s*([\s\S]*?)$/);

  const heading = titleMatch ? titleMatch[1].trim() : 'Untitled';
  let markdown = summaryMatch ? summaryMatch[1].trim() : '';

  // Strip out any accidental top-level headings or markdown anomalies
  markdown = markdown.replace(/^#.*$/gm, '').trim();

  if (!markdown) {
    throw new Error('Summary format not detected. Check prompt or API output.');
  }

  return {heading, markdown};
};
