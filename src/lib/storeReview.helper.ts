import {checkNoteCount} from './notes.counthelper';

export const shouldShowReviewModal = async (
  userId: string,
): Promise<boolean> => {
  try {
    const noteCount = await checkNoteCount(userId);

    // Show review modal on first recording
    if (noteCount === 1) {
      return true;
    }

    // Show review modal every 5 recordings after the first one
    if (noteCount > 1 && noteCount % 5 === 0) {
      return true;
    }

    return false;
  } catch (error) {
    console.error('Error checking if should show review modal:', error);
    return false;
  }
};
