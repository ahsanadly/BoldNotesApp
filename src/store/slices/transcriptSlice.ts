import {createSlice, PayloadAction} from '@reduxjs/toolkit';

interface TranscriptState {
  text: string;
  segments: string[];
}

const initialState: TranscriptState = {
  text: '',
  segments: [],
};

const transcriptSlice = createSlice({
  name: 'transcript',
  initialState,
  reducers: {
    updateTranscript: (state, action: PayloadAction<string>) => {
      state.text = action.payload;
    },
    addTranscriptSegment: (state, action: PayloadAction<string>) => {
      state.segments.push(action.payload);
    },
    clearTranscript: state => {
      state.text = '';
      state.segments = [];
    },
  },
});

export const {updateTranscript, addTranscriptSegment, clearTranscript} =
  transcriptSlice.actions;
export default transcriptSlice.reducer;
