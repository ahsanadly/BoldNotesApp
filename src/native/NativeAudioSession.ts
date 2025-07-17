import {NativeModules, Platform} from 'react-native';

const {NativeAudioSession} = NativeModules;

export const runWithBackgroundSession = async <T>(
  callback: () => Promise<T>,
): Promise<T> => {
  if (Platform.OS !== 'ios') {
    // On Android, just run the callback directly since background tasks work differently
    return await callback();
  }

  try {
    console.log('🔄 Starting background audio session...');
    await NativeAudioSession.startSession();

    console.log('⚡ Executing callback in background session...');
    const result = await callback();

    console.log('✅ Background session callback completed successfully');
    return result;
  } catch (error) {
    console.error('❌ Error in background session:', error);
    throw error;
  } finally {
    console.log('🔄 Ending background audio session...');
    await NativeAudioSession.endSession();
  }
};

export const startLiveActivityTimer = () => {
  NativeAudioSession.startLiveActivityTimer();
};
