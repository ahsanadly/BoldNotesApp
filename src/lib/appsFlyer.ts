// src/lib/appsFlyer.ts - Updated to use Singular instead of AppsFlyer
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getAttributionSource as getSingularAttributionSource,
  initSingular,
} from './singular';

const ATTR_KEY = 'af_attribution_source'; // Keep same key for backward compatibility

export async function getAttributionSource(): Promise<string | null> {
  try {
    // First try to get from Singular
    const singularSource = await getSingularAttributionSource();
    if (singularSource) {
      return singularSource;
    }

    // Fallback to old AppsFlyer data if Singular hasn't provided attribution yet
    return await AsyncStorage.getItem(ATTR_KEY);
  } catch {
    return null;
  }
}

export function initAppsFlyer(): void {
  // Initialize Singular instead of AppsFlyer
  initSingular();
}
