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
  // Check if the question is asking for action items specifically
  const isActionItemRequest =
    /action\s*item|task|todo|what\s*needs\s*to\s*be\s*done|next\s*steps/i.test(
      question,
    );

  let responseFormat = '';
  if (isActionItemRequest) {
    responseFormat = `
IMPORTANT: If you find action items in the content, format them as a structured list like this:
• [Person/Team]: [Specific action item with details]
• [Person/Team]: [Specific action item with details]

If no action items are found, clearly state: "No specific action items were mentioned in this meeting."
`;
  }

  const prompt = `You are a helpful AI assistant analyzing a meeting note. Your job is to answer questions based ONLY on the information provided in the summary and transcript below.

CRITICAL RULES:
1. ONLY answer based on the provided content - if the information isn't in the summary or transcript, say "I don't have enough information to answer that question based on the meeting content."
2. Do NOT make up or generate information that isn't present in the provided content
3. Be specific and reference the actual content when possible
4. If asked about something not mentioned in the meeting, clearly state it wasn't discussed

${responseFormat}

Summary:
${summary || 'No summary available'}

Transcript:
${transcript || 'No transcript available'}

User question: ${question}

Remember: Only answer based on the provided content. If the information isn't there, say so clearly.`;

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
