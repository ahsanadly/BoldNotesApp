import {createSlice} from '@reduxjs/toolkit';

const initialState = {
  text: '',
};

const transcriptSlice = createSlice({
  name: 'transcript',
  initialState,
  reducers: {
    resetTranscript: () => initialState,
    updateTranscript: (state, action) => {
      state.text = action.payload;
    },
  },
});

export const {updateTranscript, resetTranscript} = transcriptSlice.actions;
export default transcriptSlice.reducer;
