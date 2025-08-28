export interface SummaryTemplate {
  title: string;
  sections: string[];
  instructions: string;
}

export const SUMMARY_TEMPLATES: Record<string, SummaryTemplate> = {
  general: {
    title: 'Meeting Summary',
    sections: [
      'MEETING PURPOSE',
      'KEY TAKEAWAYS',
      'TOPICS DISCUSSED',
      'ACTION ITEMS',
      'NEXT STEPS',
    ],
    instructions:
      'Focus on meeting outcomes, decisions, and action items. Highlight who said what and what was decided.',
  },

  lecture_seminar: {
    title: 'Lecture Summary',
    sections: [
      'LECTURE TOPIC',
      'KEY CONCEPTS',
      'LEARNING OBJECTIVES',
      'MAIN POINTS',
      'IMPORTANT DEFINITIONS',
      'EXAMPLES & CASE STUDIES',
      'KEY TAKEAWAYS',
    ],
    instructions:
      'Focus on educational content, key concepts, definitions, and learning objectives. Emphasize academic insights and knowledge transfer.',
  },

  medical_consultation: {
    title: 'Medical Consultation Summary',
    sections: [
      'CONSULTATION PURPOSE',
      'SYMPTOMS DISCUSSED',
      'MEDICAL ASSESSMENT',
      'DIAGNOSIS & TREATMENT',
      'MEDICATIONS PRESCRIBED',
      'FOLLOW-UP INSTRUCTIONS',
      'LIFESTYLE RECOMMENDATIONS',
      'NEXT APPOINTMENT',
    ],
    instructions:
      'Focus on medical advice, symptoms, treatments, and follow-up instructions. Emphasize health recommendations and care instructions.',
  },

  therapy_session: {
    title: 'Therapy Session Summary',
    sections: [
      'SESSION FOCUS',
      'EMOTIONAL INSIGHTS',
      'COPING STRATEGIES',
      'PROGRESS NOTES',
      'CHALLENGES DISCUSSED',
      'TOOLS & TECHNIQUES',
      'HOMEWORK ASSIGNMENTS',
      'NEXT SESSION PLANS',
    ],
    instructions:
      'Focus on emotional insights, coping strategies, and therapeutic progress. Emphasize mental health support and personal growth.',
  },

  interview: {
    title: 'Interview Summary',
    sections: [
      'INTERVIEW TYPE',
      'CANDIDATE BACKGROUND',
      'KEY QUESTIONS ASKED',
      'CANDIDATE RESPONSES',
      'QUALIFICATIONS ASSESSED',
      'STRENGTHS IDENTIFIED',
      'AREAS OF CONCERN',
      'RECOMMENDATION',
    ],
    instructions:
      'Focus on candidate qualifications, responses to questions, and assessment of fit. Emphasize professional evaluation and hiring insights.',
  },

  conference: {
    title: 'Conference Summary',
    sections: [
      'CONFERENCE THEME',
      'KEY PRESENTATIONS',
      'BUSINESS OUTCOMES',
      'STRATEGIC DECISIONS',
      'INDUSTRY INSIGHTS',
      'NETWORKING HIGHLIGHTS',
      'ACTION ITEMS',
      'FOLLOW-UP TASKS',
    ],
    instructions:
      'Focus on business outcomes, strategic discussions, and professional networking. Emphasize industry insights and corporate decisions.',
  },

  podcast: {
    title: 'Podcast Summary',
    sections: [
      'PODCAST TOPIC',
      'MAIN DISCUSSION POINTS',
      'GUEST INSIGHTS',
      'KEY TAKEAWAYS',
      'AUDIENCE VALUE',
      'NOTABLE QUOTES',
      'RELATED TOPICS',
      'RECOMMENDATIONS',
    ],
    instructions:
      'Focus on main topics, guest insights, and audience value. Emphasize entertainment value and educational content for listeners.',
  },
};

export const getSummaryTemplate = (recordingType: string): SummaryTemplate => {
  return SUMMARY_TEMPLATES[recordingType] || SUMMARY_TEMPLATES.general;
};

export const buildTemplatePrompt = (
  template: SummaryTemplate,
  languageCode: string,
  customVocabulary?: string,
  meetingDescription?: string,
): string => {
  const customVocabularyInstruction =
    customVocabulary && customVocabulary.trim()
      ? `\n\nCUSTOM VOCABULARY TO LISTEN FOR: ${customVocabulary.trim()}\nPlease pay special attention to these terms, names, or acronyms ONLY if they actually appear in the transcript. Do not include them in the summary if they are not mentioned.`
      : '';

  const meetingDescriptionInstruction =
    meetingDescription && meetingDescription.trim()
      ? `\n\nCONTEXT: ${meetingDescription.trim()}\nUse this context to better understand the content and improve the accuracy of your summary.`
      : '';

  const sectionsList = template.sections
    .map(section => `    ${section}:`)
    .join('\n');

  return `
    Act as an expert AI assistant specializing in ${template.title.toLowerCase()}. Given the following transcript, return a professional and well-structured summary in the following EXACT format — translated fully to ${languageCode}:

    TITLE: [A concise 3-4 word title only in ${languageCode}]

${sectionsList}
    - [Relevant content for each section based on the context]

    CRITICAL REQUIREMENTS:
    - Start directly with "TITLE:" followed by the title
    - Use EXACTLY these section names: ${template.sections.join(', ')}
    - Format everything in clean **markdown** with bullet points
    - **Bold** key terms, names, decisions, and important points
    - No quotes, no repetition of the title
    - No introductory text or greetings
    - Follow the exact structure above
    - Focus on: ${
      template.instructions
    }${customVocabularyInstruction}${meetingDescriptionInstruction}

    Transcript:
    `;
};
