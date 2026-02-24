import * as Sentry from '@sentry/react-native';
import axios from 'axios';
import {GEMINI_API_KEY} from '../constants/API_KEYS';
import {buildTemplatePrompt, getSummaryTemplate} from './summaryTemplates';

export const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`;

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

const buildPrompt = (
  transcript: string,
  languageCode: string,
  customVocabulary?: string,
  meetingDescription?: string,
  recordingType?: string,
) => {
  // Get the appropriate template based on recording type
  const template = getSummaryTemplate(recordingType || 'general');

  // Build the prompt using the template
  const basePrompt = buildTemplatePrompt(
    template,
    languageCode,
    customVocabulary,
    meetingDescription,
  );

  // Ensure the prompt ends with the transcript
  return `${basePrompt}${transcript}`;
};

export const generateSummary = async (
  transcript: string,
  targetLanguage: string = 'en-US',
  customVocabulary?: string,
  meetingDescription?: string,
  recordingType?: string,
) => {
  // Check if transcript is empty, null, or contains only whitespace
  if (!transcript || transcript.trim().length === 0) {
    return {
      heading: 'No Content Available',
      markdown: 'No transcript content was provided to generate a summary.',
    };
  }

  // Track which template is being used
  const template = getSummaryTemplate(recordingType || 'general');

  const prompt = buildPrompt(
    transcript,
    targetLanguage === 'Auto Detect' ? 'en-US' : targetLanguage,
    customVocabulary,
    meetingDescription,
    recordingType,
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
