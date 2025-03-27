import {createSlice} from '@reduxjs/toolkit';

const transcriptSlice = createSlice({
  name: 'transcript',
  initialState: {
    text: '',
  },
  reducers: {
    updateTranscript: (state, action) => {
      state.text = action.payload;
    },
  },
});

export const {updateTranscript} = transcriptSlice.actions;
export default transcriptSlice.reducer;
