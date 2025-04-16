import {createSlice, PayloadAction} from '@reduxjs/toolkit';

interface SettingsState {
  language: string;
  notesLanguage: string;
}

const initialState: SettingsState = {
  language: 'en-US',
  notesLanguage: 'en-US',
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    setLanguage: (state, action: PayloadAction<string>) => {
      state.language = action.payload;
    },
    setNotesLanguage: (state, action: PayloadAction<string>) => {
      state.notesLanguage = action.payload;
    },
    resetSettings: () => initialState,
  },
});

export const {setLanguage, setNotesLanguage, resetSettings} =
  settingsSlice.actions;
export default settingsSlice.reducer;
