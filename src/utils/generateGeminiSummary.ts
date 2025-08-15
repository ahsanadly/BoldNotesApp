import axios from 'axios';
import {GEMINI_API_KEY} from '../constants/API_KEYS';
import * as Sentry from '@sentry/react-native';
export const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

// Helper function to strip markdown from text
const stripMarkdown = (text: string): string => {
  if (!text || typeof text !== 'string') {
    return '';
  }
  
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1') // Remove bold
    .replace(/\*(.*?)\*/g, '$1') // Remove italic
    .replace(/`(.*?)`/g, '$1') // Remove inline code
    .replace(/\[(.*?)\]\(.*?\)/g, '$1') // Remove links, keep text
    .replace(/^#+\s*/g, '') // Remove heading markers
    .trim();
};

const buildPrompt = (transcript: string, languageCode: string, customVocabulary?: string, meetingDescription?: string) => {
  const customVocabularyInstruction = customVocabulary && customVocabulary.trim() 
    ? `\n\nCUSTOM VOCABULARY TO LISTEN FOR: ${customVocabulary.trim()}\nPlease pay special attention to these terms, names, or acronyms ONLY if they actually appear in the transcript. Do not include them in the summary if they are not mentioned in the meeting.`
    : '';

  const meetingDescriptionInstruction = meetingDescription && meetingDescription.trim()
    ? `\n\nMEETING CONTEXT: ${meetingDescription.trim()}\nUse this context to better understand the meeting type and improve the accuracy of your summary.`
    : '';

  return `
    Act as an expert AI meeting assistant. Given the following transcript, return a professional and well-structured meeting summary in the following format — translated fully to ${languageCode}:

    TITLE: [A concise 3-4 word title only in ${languageCode}]

    MEETING PURPOSE:
    - [Brief 1-2 line statement describing the purpose of the meeting]

    KEY TAKEAWAYS:
    - [Bullet points capturing high-level insights or outcomes]
    - [Mention who said what or decided what]

    TOPICS DISCUSSED:
    - [Group discussion points by topic or feature]
    - [Sub-bullets allowed under each topic]

    ACTION ITEMS:
    - [Specific tasks assigned to people or teams]
    - [Start each item with a name if possible]

    NEXT STEPS:
    - [What's coming next — PR reviews, tests, deployments, follow-ups]

    IMPORTANT: Start directly with the TITLE section. Do not include any introductory text, greetings, or explanatory sentences before the TITLE. Begin immediately with "TITLE:" followed by the title.

    Format everything in clean **markdown**, using:
    - Bullet points for clarity
    - **Bold** key terms, names, decisions, and action points
    - No quotes, no repetition of the title
    - No introductory text or greetings${customVocabularyInstruction}${meetingDescriptionInstruction}

    Transcript:
    ${transcript}
    `;
};

export const generateSummary = async (
  transcript: string,
  targetLanguage: string = 'en-US',
  customVocabulary?: string,
  meetingDescription?: string,
) => {
  // Check if transcript is empty, null, or contains only whitespace
  if (!transcript || transcript.trim().length === 0) {
    return {
      heading: 'No Content Available',
      markdown: 'No transcript content was provided to generate a summary.',
    };
  }

  const prompt = buildPrompt(
    transcript,
    targetLanguage === 'Auto Detect' ? 'en-US' : targetLanguage,
    customVocabulary,
    meetingDescription,
  );

  try {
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

    const summary = response.data.candidates[0].content.parts[0].text;
    const titleMatch = summary.match(/TITLE:\s*(.*?)(?=\n)/);
    const heading = titleMatch
      ? stripMarkdown(titleMatch[1].trim())
      : `New Bold Note - ${new Date().toLocaleDateString('en-US', {
          weekday: 'long',
        })}`;
    let markdown = summary.replace(/TITLE:.*\n/, '').trim();
    return {
      heading: heading,
      markdown: markdown,
    };
  } catch (error) {
    console.error('Error generating summary:', error);
    Sentry.captureException(error, {
      tags: {
        component: 'gemini-summary',
        language: targetLanguage,
      },
      extra: {
        transcript_length: transcript.length,
      },
    });

    return {
      heading: 'Error',
      markdown: 'Error',
    };
  }
};
