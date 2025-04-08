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
        Act as an expert meeting assistant. First, create a very brief title (4-5 words max) that captures the main topic.
        Then, analyze the transcript and create a well-structured summary.
        
        Format your response exactly like this:
        TITLE: [Your 4-5 word title here]
        ---
        [Then your markdown summary below:]
        # [Same title as above]
        
        ## Major Topic 1
        - Key point about the topic
        - Another important point
          - Sub-point with more detail
          - Additional detail
        
        ## Major Topic 2
        - Important point
        **Key Decisions:**
        - Decision 1
        - Decision 2

        Make sure to:
        1. Use proper markdown headings (# for title, ## for sections)
        2. Use bullet points (-) for key points
        3. Use nested bullets for sub-points
        4. Use **bold** for emphasis on important terms or decisions
        5. Keep the structure clean and consistent
        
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
