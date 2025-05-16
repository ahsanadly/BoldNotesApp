// src/store/slices/foldersSlice.ts
import {createSlice, PayloadAction} from '@reduxjs/toolkit';

export interface Folder {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

interface FoldersState {
  folders: Folder[];
  selectedFolderId: string | null;
}

const initialState: FoldersState = {
  folders: [],
  selectedFolderId: null,
};

const foldersSlice = createSlice({
  name: 'folders',
  initialState,
  reducers: {
    setFolders: (state, action: PayloadAction<Folder[]>) => {
      state.folders = action.payload;
    },
    addFolder: (state, action: PayloadAction<Folder>) => {
      state.folders.push(action.payload);
    },
    setSelectedFolder: (state, action: PayloadAction<string | null>) => {
      state.selectedFolderId = action.payload;
    },
  },
});

export const {setFolders, addFolder, setSelectedFolder} = foldersSlice.actions;
export default foldersSlice.reducer;
