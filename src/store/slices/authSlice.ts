import {createSlice, PayloadAction} from '@reduxjs/toolkit';

interface AuthState {
  isAuthenticated: boolean;
  user: any | null;
  onboardingComplete: boolean;
  googleAccessToken: string | null;
  googleRefreshToken: string | null;
  googleAccessTokenExpiresAt: number | null;
}

const initialState: AuthState = {
  isAuthenticated: false,
  user: null,
  onboardingComplete: false,
  googleAccessToken: null,
  googleRefreshToken: null,
  googleAccessTokenExpiresAt: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    resetAuth: () => initialState,
    setOnboardingComplete: (state, action: PayloadAction<boolean>) => {
      state.onboardingComplete = action.payload;
    },
    setUser: (state, action: PayloadAction<any>) => {
      state.user = action.payload;
      state.isAuthenticated = true;
    },
    setGoogleAccessToken: (state, action: PayloadAction<string>) => {
      state.googleAccessToken = action.payload;
    },
    setGoogleTokens: (
      state,
      action: PayloadAction<{
        accessToken: string;
        refreshToken?: string | null;
        expiresAt?: number | null;
      }>,
    ) => {
      state.googleAccessToken = action.payload.accessToken;
      if (typeof action.payload.refreshToken !== 'undefined') {
        state.googleRefreshToken = action.payload.refreshToken;
      }
      if (typeof action.payload.expiresAt !== 'undefined') {
        state.googleAccessTokenExpiresAt = action.payload.expiresAt ?? null;
      }
    },
    clearGoogleTokens: state => {
      state.googleAccessToken = null;
      state.googleRefreshToken = null;
      state.googleAccessTokenExpiresAt = null;
    },
    logout: state => {
      state.user = null;
      state.isAuthenticated = false;
      state.googleAccessToken = null;
      state.googleRefreshToken = null;
      state.googleAccessTokenExpiresAt = null;
    },
    updateUser: (state, action: PayloadAction<any>) => {
      state.user = {...state.user, ...action.payload};
    },
  },
});

export const {
  setUser,
  logout,
  setOnboardingComplete,
  updateUser,
  setGoogleAccessToken,
  setGoogleTokens,
  clearGoogleTokens,
  resetAuth,
} = authSlice.actions;
export default authSlice.reducer;
