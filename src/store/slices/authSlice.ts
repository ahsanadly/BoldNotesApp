import {createSlice, PayloadAction} from '@reduxjs/toolkit';

interface AuthState {
  isAuthenticated: boolean;
  user: any | null;
  onboardingComplete: boolean;
}

const initialState: AuthState = {
  isAuthenticated: false,
  user: null,
  onboardingComplete: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setOnboardingComplete: (state, action: PayloadAction<boolean>) => {
      state.onboardingComplete = action.payload;
    },
    setUser: (state, action: PayloadAction<any>) => {
      state.user = action.payload;
      state.isAuthenticated = true;
    },
    logout: state => {
      state.user = null;
      state.isAuthenticated = false;
    },
    updateUser: (state, action: PayloadAction<any>) => {
      state.user = {...state.user, ...action.payload};
    },
  },
});

export const {setUser, logout, setOnboardingComplete, updateUser} =
  authSlice.actions;
export default authSlice.reducer;
