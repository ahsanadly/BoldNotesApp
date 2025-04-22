// store/subscriptionSlice.ts
import {createSlice} from '@reduxjs/toolkit';
import {SubscriptionStatus} from '@superwall/react-native-superwall';

const initialState: {
  status: SubscriptionStatus;
  isPremium: boolean;
} = {
  isPremium: false,
  status: SubscriptionStatus.Unknown(),
};

const subscriptionSlice = createSlice({
  name: 'subscription',
  initialState,
  reducers: {
    setSubscriptionStatus: (state, action) => {
      state.isPremium = action.payload.isPremium;
      state.status = action.payload.status;
    },
    resetSubscription: () => initialState,
  },
});

export const {setSubscriptionStatus, resetSubscription} =
  subscriptionSlice.actions;
export default subscriptionSlice.reducer;
