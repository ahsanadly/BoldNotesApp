import axios from 'axios';
import {GEMINI_API_KEY} from '../constants/API_KEYS';
import * as Sentry from '@sentry/react-native';
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

const buildPrompt = (transcript: string, languageCode: string) => `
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

    Format everything in clean **markdown**, using:
    - Bullet points for clarity
    - **Bold** key terms, names, decisions, and action points
    - No quotes, no repetition of the title

    Transcript:
    ${transcript}
    `;

const formatMarkdownHeadings = (text: string) => {
  return text
    .replace(/^([A-Z ]+):$/gm, (_, header) => `### ${header.trim()}`)
    .replace(/^- ([A-Z][^\n:]+):/gm, (_, subtopic) => `#### ${subtopic.trim()}`)
    .replace(/\n{2,}/g, '\n\n');
};

export const generateSummary = async (
  transcript: string,
  targetLanguage: string = 'en-US',
) => {
  const prompt = buildPrompt(transcript, targetLanguage);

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
    const heading = titleMatch ? titleMatch[1].trim() : 'Untitled';
    let markdown = summary.replace(/TITLE:.*\n/, '').trim();
    return {
      heading: heading,
      markdown: formatMarkdownHeadings(markdown),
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
