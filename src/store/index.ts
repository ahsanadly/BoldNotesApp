import {configureStore} from '@reduxjs/toolkit';
import {persistStore, persistReducer} from 'redux-persist';
import AsyncStorage from '@react-native-async-storage/async-storage';
import transcriptReducer from './slices/transcriptSlice';
import authReducer from './slices/authSlice';
import notesReducer from './slices/notesSlice';
import settingsReducer from './slices/settingsSlice';
import subscriptionReducer from './slices/subscriptionSlice';
import localNotesReducer from './slices/localNotesSlice';
import foldersReducer from './slices/foldersSlice';

const authPersistConfig = {
  key: 'auth',
  storage: AsyncStorage,
};

const transcriptPersistConfig = {
  key: 'transcript',
  storage: AsyncStorage,
};

const notesPersistConfig = {
  key: 'notes',
  storage: AsyncStorage,
};

const settingsPersistConfig = {
  key: 'settings',
  storage: AsyncStorage,
};

const localNotesPersistConfig = {
  key: 'localNotes',
  storage: AsyncStorage,
};

const foldersPersistConfig = {
  key: 'folders',
  storage: AsyncStorage,
};

const persistedAuthReducer = persistReducer(authPersistConfig, authReducer);
const persistedTranscriptReducer = persistReducer(
  transcriptPersistConfig,
  transcriptReducer,
);
const persistedNotesReducer = persistReducer(notesPersistConfig, notesReducer);
const persistedSettingsReducer = persistReducer(
  settingsPersistConfig,
  settingsReducer,
);
const persistedLocalNotesReducer = persistReducer(
  localNotesPersistConfig,
  localNotesReducer,
);
const persistedFoldersReducer = persistReducer(
  foldersPersistConfig,
  foldersReducer,
);
const rootReducer = {
  auth: persistedAuthReducer,
  transcript: persistedTranscriptReducer,
  notes: persistedNotesReducer,
  settings: persistedSettingsReducer,
  subscription: subscriptionReducer,
  localNotes: persistedLocalNotesReducer,
  folders: persistedFoldersReducer,
};

export const store = configureStore({
  reducer: rootReducer,
  middleware: getDefaultMiddleware =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
      },
    }),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
