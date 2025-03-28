import {configureStore} from '@reduxjs/toolkit';
import {persistStore, persistReducer} from 'redux-persist';
import AsyncStorage from '@react-native-async-storage/async-storage';
import transcriptReducer from './slices/transcriptSlice';
import authReducer from './slices/authSlice';
import notesReducer from './slices/notesSlice';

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

const persistedAuthReducer = persistReducer(authPersistConfig, authReducer);
const persistedTranscriptReducer = persistReducer(
  transcriptPersistConfig,
  transcriptReducer,
);
const persistedNotesReducer = persistReducer(notesPersistConfig, notesReducer);

export const store = configureStore({
  reducer: {
    auth: persistedAuthReducer,
    transcript: persistedTranscriptReducer,
    notes: persistedNotesReducer,
  },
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
