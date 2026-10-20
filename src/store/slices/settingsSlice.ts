import {createSlice, PayloadAction} from '@reduxjs/toolkit';

interface SettingsState {
  language: string;
  notesLanguage: string;
  showAppLogo: boolean;
  appInstalled: boolean;
  generateShareUrls: boolean;
  customVocabulary: string;
  defaultMeetingDescription: string;
  aiDataConsent: boolean;
  aiDataConsentDate: string | null;
}

const initialState: SettingsState = {
  language: 'en-US',
  notesLanguage: 'en-US',
  showAppLogo: true,
  appInstalled: false,
  generateShareUrls: true,
  customVocabulary: '',
  defaultMeetingDescription: '',
  aiDataConsent: false,
  aiDataConsentDate: null,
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
    setAiDataConsent: (state, action: PayloadAction<boolean>) => {
      state.aiDataConsent = action.payload;
      state.aiDataConsentDate = action.payload
        ? new Date().toISOString()
        : null;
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
  setAiDataConsent,
  resetSettings,
} = settingsSlice.actions;
export default settingsSlice.reducer;
