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
}

interface NotesState {
  notes: Note[];
  totalNotes: number;
}

const initialState: NotesState = {
  notes: [],
  totalNotes: 0,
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
  },
});

export const {addNote, resetNotes, updateNote, setNotes, setTotalNotes} =
  notesSlice.actions;
export default notesSlice.reducer;
