import axios from 'axios';
import {GEMINI_API_URL} from './generateGeminiSummary';

export async function askGeminiAboutNote({
  summary,
  transcript,
  question,
}: {
  summary?: string;
  transcript?: string;
  question: string;
}): Promise<string> {
  const prompt = `You are a helpful assistant. Here is the context of a meeting note. 
The summary and transcript may contain markdown formatting, but please answer the user's question in a plain, conversational text message (no markdown, no lists, no headings, just a direct answer).

Summary:
${summary || ''}

Transcript:
${transcript || ''}

User question: ${question}`;

  const response = await axios.post(
    `${GEMINI_API_URL}`,
    {
      contents: [{parts: [{text: prompt}]}],
    },
    {
      headers: {
        'Content-Type': 'application/json',
      },
    },
  );

  // Adjust this depending on Gemini's response structure
  return response.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
}
