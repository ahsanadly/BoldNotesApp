import Superwall, {
  LogLevel,
  SuperwallOptions,
} from '@superwall/react-native-superwall';
import {useEffect} from 'react';
import {SUPERWALL_API_KEY} from '../constants/API_KEYS';
import {SuperWallDelegateMain} from '../delegates/SuperWallDelegate';

export function useSuperwallSetup(): void {
  useEffect(() => {
    try {
      const delegate = new SuperWallDelegateMain();
      const options = new SuperwallOptions();
      options.logging.level = LogLevel.Error; // Only show errors, not info/debug
      options.paywalls.shouldPreload = true;
      Superwall.configure({
        apiKey: SUPERWALL_API_KEY,
        options: options,
      });
      Superwall.shared.setDelegate(delegate);
    } catch (error) {
      console.error('🔍 App: Error initializing SuperWall:', error);
    }
  }, []);
}
