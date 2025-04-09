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
): Promise<{heading: string; markdown: string}> => {
  const res = await fetch('https://api.cohere.ai/v1/chat', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${COHERE_API_KEY}`,
      'Content-Type': 'application/json',
      'Cohere-Version': '2022-12-06',
    },
    body: JSON.stringify({
      message: `
        Act as an expert meeting assistant. Create a concise title (3-4 words max) that captures the main topic.
        Analyze the transcript and generate a well-structured summary in markdown format.

        Format your response exactly like this:
        TITLE: [Your 3-4 word title here]

        [Then your markdown summary below:]
        # [Same title as above]

        Identify and summarize the main topics discussed. Use markdown headings for each topic and bullet points for key points. Use **bold** for emphasis where necessary.

        Transcript: ${text}
      `,
      model: 'command',
      temperature: 0.3,
      chat_history: [],
      prompt_truncation: 'AUTO',
      connectors: [],
      preamble_override:
        'You are an expert meeting assistant that creates well-structured summaries in markdown format.',
    }),
  });

  const data = await res.json();

  if (data?.text) {
    // Extract the title and markdown separately
    const [titleLine, ...rest] = data.text.split('\n');
    const heading = titleLine.replace('TITLE:', '').trim();
    const markdown = rest.slice(1).join('\n').trim(); // Skip the "---" line

    return {
      heading,
      markdown,
    };
  } else {
    console.error('Cohere Error:', data);
    throw new Error('Failed to summarize.');
  }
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
