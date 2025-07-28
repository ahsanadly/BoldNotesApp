# CollectionManager Component

A reusable component for managing note collections/bookmarks across the app.

## Features

- Add/remove notes from collections
- Create new collections
- Handle sample notes (read-only)
- Loading states
- Error handling
- Consistent UI across screens

## Usage

### Basic Usage

```tsx
import CollectionManager from '../components/CollectionManager';
import {useCollectionManager} from '../hooks/useCollectionManager';

function MyScreen() {
  const {
    showCollectionModal,
    noteFolderIds,
    isFolderStatusLoading,
    openCollectionModal,
    closeCollectionModal,
    handleCollectionChange,
  } = useCollectionManager({
    noteId: 'note-id',
    isSampleNote: false,
  });

  return (
    <View>
      <TouchableOpacity onPress={openCollectionModal}>
        <Text>Add to Collection</Text>
      </TouchableOpacity>

      <CollectionManager
        isVisible={showCollectionModal}
        onClose={closeCollectionModal}
        noteId="note-id"
        onCollectionChange={handleCollectionChange}
        isSampleNote={false}
      />
    </View>
  );
}
```

### With NoteCard Component

```tsx
import SwipeableNoteCard from '../components/NoteCard';

function MyScreen() {
  const handleBookmarkPress = (noteId: string) => {
    setSelectedNoteId(noteId);
    openCollectionModal();
  };

  return (
    <SwipeableNoteCard
      title="Note Title"
      date="2024-01-01"
      onPress={() => {}}
      onBookmark={() => handleBookmarkPress(note.id)}
      onShare={() => {}}
      onDelete={() => {}}
    />
  );
}
```

### With Refetch Logic

```tsx
function MyScreen() {
  const {fetchNotes, fetchFolders} = useMyDataHooks();

  return (
    <CollectionManager
      isVisible={showCollectionModal}
      onClose={closeCollectionModal}
      noteId="note-id"
      onCollectionChange={handleCollectionChange}
      onCollectionUpdate={() => {
        // Refetch data to update the UI
        fetchNotes();
        fetchFolders();
      }}
      isSampleNote={false}
    />
  );
}
```

## Props

### CollectionManager Props

- `isVisible: boolean` - Controls modal visibility
- `onClose: () => void` - Called when modal is closed
- `noteId: string` - The ID of the note to manage
- `onCollectionChange?: (folderIds: string[]) => void` - Called when collections change
- `onCollectionUpdate?: () => void` - Called when collections are modified (add/remove/create)
- `showCreateFolder?: boolean` - Whether to show create folder input
- `isSampleNote?: boolean` - Whether this is a sample note (read-only)

### useCollectionManager Hook

Returns:

- `showCollectionModal: boolean` - Modal visibility state
- `noteFolderIds: string[]` - Current folder IDs for the note
- `isFolderStatusLoading: boolean` - Loading state
- `openCollectionModal: () => void` - Open modal function
- `closeCollectionModal: () => void` - Close modal function
- `handleCollectionChange: (folderIds: string[]) => void` - Handle collection changes
- `fetchNoteFolders: () => Promise<void>` - Fetch note folders

## Implementation Details

The component handles:

- Fetching user folders from Supabase
- Managing note-folder relationships
- Creating new folders
- Loading states and error handling
- Sample note restrictions
- Consistent styling with the app theme

## Files

- `src/components/CollectionManager.tsx` - Main component
- `src/hooks/useCollectionManager.ts` - Custom hook for state management
- Updated `src/screens/NoteViewScreen.tsx` - Uses new component
- Updated `src/screens/NotesListScreen.tsx` - Uses new component
- Updated `src/components/NoteCard.tsx` - Added onBookmark prop
