export const RECORDING_TYPES = {
  GENERAL: {
    id: 'general',
    name: 'General',
    description: 'General conversations, meetings, and discussions',
    icon: '🎙️',
  },
  LECTURE_SEMINAR: {
    id: 'lecture_seminar',
    name: 'Lecture/Seminar',
    description: 'Academic lectures, educational content, and presentations',
    icon: '🎓',
  },
  MEDICAL_CONSULTATION: {
    id: 'medical_consultation',
    name: 'Medical Consultation',
    description: 'Doctor appointments, health discussions, and medical advice',
    icon: '🏥',
  },
  THERAPY_SESSION: {
    id: 'therapy_session',
    name: 'Therapy Session',
    description:
      'Counseling sessions, therapy meetings, and mental health discussions',
    icon: '🧠',
  },
  INTERVIEW: {
    id: 'interview',
    name: 'Interview',
    description: 'Job interviews, media interviews, and Q&A sessions',
    icon: '📝',
  },
  CONFERENCE: {
    id: 'conference',
    name: 'Conference',
    description:
      'Business conferences, industry events, and professional meetings',
    icon: '🏢',
  },
  PODCAST: {
    id: 'podcast',
    name: 'Podcast',
    description: 'Podcast recordings, audio content, and broadcast material',
    icon: '🎧',
  },
};

export const DEFAULT_RECORDING_TYPE = RECORDING_TYPES.GENERAL;

export type RecordingTypeId = keyof typeof RECORDING_TYPES;
