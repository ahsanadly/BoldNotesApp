import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export interface Note {
  id: string;
  title: string;
  text: string;
  audio_url?: string;
  created_at: string;
  duration: number;
  summary?: string;
  transcript: any;
  folder_name?: string;
  public_note?: boolean;
  meetingId?: string; // Google Calendar event ID
}

export interface ProcessingNote {
  id: string;
  title: string;
  audioPath: string;
  duration: number;
  created_at: string;
  progress: number;
  currentStep: number;
  steps: Array<{
    label: string;
    completed: boolean;
    current: boolean;
  }>;
}

interface NotesState {
  notes: Note[];
  totalNotes: number;
  processingNotes: ProcessingNote[];
}

const initialState: NotesState = {
  notes: [],
  totalNotes: 0,
  processingNotes: [],
};

const notesSlice = createSlice({
  name: 'notes',
  initialState,
  reducers: {
    resetNotes: () => initialState,
    addNote: (state, action: PayloadAction<Note>) => {
      state.notes.unshift(action.payload); // Add new note at the beginning
    },
    updateNote: (state, action) => {
      const index = state.notes.findIndex(
        note => note.id === action.payload.id,
      );
      if (index !== -1) {
        state.notes[index] = action.payload;
      }
    },
    setNotes: (state, action) => {
      state.notes = action.payload;
    },
    setTotalNotes: (state, action) => {
      state.totalNotes = action.payload;
    },
    addProcessingNote: (state, action: PayloadAction<ProcessingNote>) => {
      state.processingNotes.unshift(action.payload);
    },
    updateProcessingNote: (
      state,
      action: PayloadAction<{id: string; updates: Partial<ProcessingNote>}>,
    ) => {
      const {id, updates} = action.payload;
      const index = state.processingNotes.findIndex(note => note.id === id);
      if (index !== -1) {
        state.processingNotes[index] = {
          ...state.processingNotes[index],
          ...updates,
        };
      }
    },
    removeProcessingNote: (state, action: PayloadAction<string>) => {
      state.processingNotes = state.processingNotes.filter(
        note => note.id !== action.payload,
      );
    },
  },
});

export const {
  addNote,
  resetNotes,
  updateNote,
  setNotes,
  setTotalNotes,
  addProcessingNote,
  updateProcessingNote,
  removeProcessingNote,
} = notesSlice.actions;
export default notesSlice.reducer;
