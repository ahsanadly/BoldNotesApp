import { configureStore } from '@reduxjs/toolkit';
import { persistStore, persistReducer } from 'redux-persist';
import AsyncStorage from '@react-native-async-storage/async-storage';
import transcriptReducer from './slices/transcriptSlice';
import authReducer from './slices/authSlice';

const authPersistConfig = {
  key: 'auth',
  storage: AsyncStorage,
};

const transcriptPersistConfig = {
  key: 'transcript',
  storage: AsyncStorage,
};

const persistedAuthReducer = persistReducer(authPersistConfig, authReducer);
const persistedTranscriptReducer = persistReducer(transcriptPersistConfig, transcriptReducer);

export const store = configureStore({
  reducer: {
    auth: persistedAuthReducer,
    transcript: persistedTranscriptReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
      },
    }),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
