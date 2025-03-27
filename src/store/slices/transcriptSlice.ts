import {createSlice, PayloadAction} from '@reduxjs/toolkit';

interface Transcript {
  id: string;
  text: string;
  summary: string;
  timestamp: number;
}

interface TranscriptState {
  transcripts: Transcript[];
  currentTranscript: Transcript | null;
}

const initialState: TranscriptState = {
  transcripts: [],
  currentTranscript: null,
};

const transcriptSlice = createSlice({
  name: 'transcript',
  initialState,
  reducers: {
    addTranscript: (state, action: PayloadAction<Transcript>) => {
      state.transcripts.push(action.payload);
    },
    setCurrentTranscript: (state, action: PayloadAction<Transcript>) => {
      state.currentTranscript = action.payload;
    },
  },
});

export const {addTranscript, setCurrentTranscript} = transcriptSlice.actions;
export default transcriptSlice.reducer;
