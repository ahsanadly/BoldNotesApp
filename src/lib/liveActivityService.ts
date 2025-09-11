import {Platform} from 'react-native';
import NativeAudioSession from '../native/NativeAudioSession';

class LiveActivityService {
  private static instance: LiveActivityService;
  private isCleaningUp = false;

  static getInstance(): LiveActivityService {
    if (!LiveActivityService.instance) {
      LiveActivityService.instance = new LiveActivityService();
    }
    return LiveActivityService.instance;
  }

  /**
   * Ensures all live activities are ended, regardless of app state
   * This is the main cleanup method that should be called when recording completes
   */
  async ensureAllActivitiesEnded(): Promise<void> {
    if (Platform.OS !== 'ios') {
      return;
    }

    if (this.isCleaningUp) {
      console.log('🔄 Live activity cleanup already in progress, skipping...');
      return;
    }

    this.isCleaningUp = true;
    console.log('🧹 Ensuring all live activities are ended...');

    try {
      // First, try the normal cleanup
      NativeAudioSession.endLiveActivityTimer();

      // Then force end all activities with a small delay to avoid race conditions
      setTimeout(() => {
        NativeAudioSession.forceEndAllActivities();

        // Final cleanup check after a longer delay
        setTimeout(() => {
          NativeAudioSession.checkAndEndRemainingActivities();
          this.isCleaningUp = false;
        }, 1000);
      }, 200);
    } catch (error) {
      console.error('❌ Error in ensureAllActivitiesEnded:', error);
      this.isCleaningUp = false;
    }
  }

  /**
   * Clean up any remaining activities on app startup
   * This handles cases where the app crashed and left live activities running
   */
  async cleanupOnAppStartup(): Promise<void> {
    if (Platform.OS !== 'ios') {
      return;
    }

    console.log('🚀 Cleaning up live activities on app startup...');

    try {
      // Use the check method which is designed for startup cleanup
      NativeAudioSession.checkAndEndRemainingActivities();
    } catch (error) {
      console.error('❌ Error cleaning up live activities on startup:', error);
    }
  }

  /**
   * Clean up when recording stops (before processing starts)
   */
  async cleanupOnRecordingStop(): Promise<void> {
    if (Platform.OS !== 'ios') {
      return;
    }

    console.log('⏹️ Cleaning up live activities on recording stop...');

    try {
      NativeAudioSession.endLiveActivityTimer();
    } catch (error) {
      console.error(
        '❌ Error cleaning up live activities on recording stop:',
        error,
      );
    }
  }

  /**
   * Clean up when user navigates to recording screen
   * This ensures any previous live activities are cleared before starting new recording
   */
  async cleanupOnRecordingScreenEnter(): Promise<void> {
    if (Platform.OS !== 'ios') {
      return;
    }

    console.log('🎬 Cleaning up live activities on recording screen enter...');

    try {
      // Use a lighter cleanup method for screen entry
      NativeAudioSession.checkAndEndRemainingActivities();
    } catch (error) {
      console.error(
        '❌ Error cleaning up live activities on recording screen enter:',
        error,
      );
    }
  }

  /**
   * Clean up when processing completes
   */
  async cleanupOnProcessingComplete(): Promise<void> {
    if (Platform.OS !== 'ios') {
      return;
    }

    console.log('✅ Cleaning up live activities on processing complete...');
    await this.ensureAllActivitiesEnded();
  }

  /**
   * Clean up when there's an error
   */
  async cleanupOnError(): Promise<void> {
    if (Platform.OS !== 'ios') {
      return;
    }

    console.log('❌ Cleaning up live activities on error...');
    await this.ensureAllActivitiesEnded();
  }

  /**
   * Clean up when component unmounts
   */
  async cleanupOnUnmount(): Promise<void> {
    if (Platform.OS !== 'ios') {
      return;
    }

    console.log('🚪 Cleaning up live activities on component unmount...');
    await this.ensureAllActivitiesEnded();
  }

  /**
   * Clean up when app becomes active again
   * This handles cases where cleanup might have been missed
   */
  async cleanupOnAppActive(): Promise<void> {
    if (Platform.OS !== 'ios') {
      return;
    }

    console.log(
      '📱 App becoming active, checking for any remaining live activities...',
    );
    // Use a lighter cleanup method for app becoming active
    try {
      NativeAudioSession.checkAndEndRemainingActivities();
    } catch (error) {
      console.error(
        '❌ Error cleaning up live activities on app active:',
        error,
      );
    }
  }
}

export default LiveActivityService.getInstance();
