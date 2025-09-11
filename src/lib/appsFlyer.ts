// src/lib/appsFlyer.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import appsFlyer from 'react-native-appsflyer';
import {APPSFLYER_APP_ID, APPSFLYER_DEV_KEY} from '../constants/API_KEYS';

const ATTR_KEY = 'af_attribution_source';

export async function getAttributionSource(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(ATTR_KEY);
  } catch {
    return null;
  }
}

export function initAppsFlyer(): void {
  // if (__DEV__) return;

  try {
    appsFlyer.initSdk(
      {
        devKey: APPSFLYER_DEV_KEY,
        appId: APPSFLYER_APP_ID,
        isDebug: true,
        onInstallConversionDataListener: true,
      },
      () => {
        // listen once
        const unsub = appsFlyer.onInstallConversionData(async (res: any) => {
          try {
            const data = res?.data ?? res ?? {};
            const mediaSource = data?.media_source ?? 'organic';

            // normalize a bit
            let source = mediaSource.toLowerCase();
            if (source.includes('facebook') || source.includes('meta')) {
              source = 'meta';
            } else if (source.includes('google')) {
              source = 'google';
            } else if (data?.af_status === 'Organic') {
              source = 'organic';
            } else {
              source = mediaSource;
            }

            await AsyncStorage.setItem(ATTR_KEY, source);
            console.log('📦 Saved attribution source:', source);

            unsub?.(); // unsubscribe after first call
          } catch (e) {
            console.warn('Failed to save AppsFlyer attribution', e);
          }
        });
      },
      err => {
        console.error('AppsFlyer SDK initialization error:', err);
      },
    );
  } catch (e) {
    console.error('Failed to initialize AppsFlyer:', e);
  }
}
