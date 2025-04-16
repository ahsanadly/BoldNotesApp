import {COHERE_API_KEY, OPENAI_API_KEY} from '../constants/API_KEYS';

// utils/summarizerAPI.ts
export const summarizeTextOpenAI = async (text: string): Promise<string> => {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content: 'Summarize the following text briefly and clearly.',
        },
        {role: 'user', content: text},
      ],
    }),
  });
  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() || 'Could not summarize.';
};

export const summarizeTextCohere = async (
  text: string,
  targetLanguage: string = 'en-US',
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
        Act as an expert meeting assistant. You will receive a transcript and must always return a consistent output format, regardless of how short or long the transcript is.

        Return your response in the following format, translated to ${languageCode} language:

        TITLE: [Concise 3-4 word title only in ${languageCode} language]

        SUMMARY:
        [Markdown-formatted bullet points only — no title, no introduction, no # headings, and no quotes or explanations]

        Use markdown formatting with:
        - Bullet points for clarity
        - **Bold** key terms
        - Never repeat the title inside the summary.

        Transcript: ${text}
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

// Alternatively, we could use OpenAI for this specific structured summary
export const summarizeTextStructured = async (
  text: string,
): Promise<string> => {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-3.5-turbo',
      messages: [
        {
          role: 'system',
          content:
            'You are an expert meeting assistant that creates well-structured summaries. Always respond in valid JSON format.',
        },
        {
          role: 'user',
          content: text,
        },
      ],
      temperature: 0.3,
    }),
  });

  const data = await res.json();
  if (data.choices?.[0]?.message?.content) {
    return data.choices[0].message.content;
  } else {
    console.error('OpenAI Error:', data);
    throw new Error('Failed to summarize.');
  }
};
