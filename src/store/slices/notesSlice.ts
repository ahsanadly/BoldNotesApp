import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export interface Note {
  id: string;
  title: string;
  text: string;
  audioPath: string;
  date: string;
  duration: number;
  summary?: string;
}

interface NotesState {
  notes: Note[];
}

const initialState: NotesState = {
  notes: [],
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
  },
});

export const {addNote, resetNotes, updateNote} = notesSlice.actions;
export default notesSlice.reducer;
