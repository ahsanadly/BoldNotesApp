import {createSlice, PayloadAction} from '@reduxjs/toolkit';

interface SettingsState {
  language: string;
  notesLanguage: string;
  showAppLogo: boolean;
  appInstalled: boolean;
  generateShareUrls: boolean;
  customVocabulary: string;
  defaultMeetingDescription: string;
}

const initialState: SettingsState = {
  language: 'en-US',
  notesLanguage: 'en-US',
  showAppLogo: true,
  appInstalled: false,
  generateShareUrls: true,
  customVocabulary: '',
  defaultMeetingDescription: '',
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
    setGenerateShareUrls: (state, action: PayloadAction<boolean>) => {
      state.generateShareUrls = action.payload;
    },
    setCustomVocabulary: (state, action: PayloadAction<string>) => {
      state.customVocabulary = action.payload;
    },
    setDefaultMeetingDescription: (state, action: PayloadAction<string>) => {
      state.defaultMeetingDescription = action.payload;
    },
    resetSettings: () => initialState,
  },
});

export const {
  setLanguage,
  setNotesLanguage,
  setShowAppLogo,
  setAppInstalled,
  setGenerateShareUrls,
  setCustomVocabulary,
  setDefaultMeetingDescription,
  resetSettings,
} = settingsSlice.actions;
export default settingsSlice.reducer;
