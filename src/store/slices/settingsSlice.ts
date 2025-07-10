import {createSlice, PayloadAction} from '@reduxjs/toolkit';

interface SettingsState {
  language: string;
  notesLanguage: string;
  showAppLogo: boolean;
  appInstalled: boolean;
}

const initialState: SettingsState = {
  language: 'en-US',
  notesLanguage: 'en-US',
  showAppLogo: true,
  appInstalled: false,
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
    setShowAppLogo: (state, action: PayloadAction<boolean>) => {
      state.showAppLogo = action.payload;
    },
    setAppInstalled: (state, action: PayloadAction<boolean>) => {
      state.appInstalled = action.payload;
    },
    resetSettings: () => initialState,
  },
});

export const {
  setLanguage,
  setNotesLanguage,
  setShowAppLogo,
  setAppInstalled,
  resetSettings,
} = settingsSlice.actions;
export default settingsSlice.reducer;
