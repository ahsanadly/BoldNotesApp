import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export interface Note {
  id: string;
  title: string;
  text: string;
  audioPath: string;
  date: string;
  duration: number;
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
  },
});

export const {addNote, resetNotes} = notesSlice.actions;
export default notesSlice.reducer;
