import {createSlice, PayloadAction} from '@reduxjs/toolkit';

interface LocalNote {
  id: string;
  title: string;
  text: string;
  summary: string;
  audio_path: string;
  created_at: string;
  duration: number;
  transcript: any[];
  synced: boolean;
  meetingId?: string; // Google Calendar event ID
}

interface LocalNotesState {
  notes: LocalNote[];
}

const initialState: LocalNotesState = {
  notes: [],
};

const localNotesSlice = createSlice({
  name: 'localNotes',
  initialState,
  reducers: {
    addLocalNote: (state, action: PayloadAction<LocalNote>) => {
      state.notes.push(action.payload);
    },
    removeLocalNote: (state, action: PayloadAction<string>) => {
      state.notes = state.notes.filter(note => note.id !== action.payload);
    },
    updateLocalNote: (
      state,
      action: PayloadAction<{id: string; updates: Partial<LocalNote>}>,
    ) => {
      const {id, updates} = action.payload;
      const noteIndex = state.notes.findIndex(note => note.id === id);
      if (noteIndex !== -1) {
        state.notes[noteIndex] = {...state.notes[noteIndex], ...updates};
      }
    },
  },
});

export const {addLocalNote, removeLocalNote, updateLocalNote} =
  localNotesSlice.actions;
export default localNotesSlice.reducer;
