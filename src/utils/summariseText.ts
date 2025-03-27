// utils/summarizerAPI.ts
export const summarizeTextOpenAI = async (text: string): Promise<string> => {
  const OPENAI_API_KEY =
    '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';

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

export const summarizeTextCohere = async (text: string): Promise<string> => {
  const COHERE_API_KEY = '6fvD3SuRaARG96A7IYq4OKIFngo1AF9devpql0ql';

  const res = await fetch('https://api.cohere.ai/v1/summarize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${COHERE_API_KEY}`,
      'Content-Type': 'application/json',
      'Cohere-Version': '2022-12-06',
    },
    body: JSON.stringify({
      text,
      length: 'medium', // can be 'short', 'medium', 'long'
      format: 'paragraph', // or 'bullets'
      model: 'command', // free tier model
      extractiveness: 'auto', // 'low', 'medium', 'high', 'auto'
    }),
  });

  const data = await res.json();

  if (data?.summary) {
    return data.summary;
  } else {
    console.error('Cohere Error:', data);
    return 'Failed to summarize.';
  }
};
