import {store} from '../store';
import Superwall from '@superwall/react-native-superwall';
import {LogLevel, SuperwallDelegate} from '@superwall/react-native-superwall';
import {identifyUserSuperwall} from '../lib/useMarketingServiceHooks';
import {setSubscriptionStatus} from '../store/slices/subscriptionSlice';
import {SuperwallEventInfo} from '@superwall/react-native-superwall/lib/typescript/src/public/SuperwallEventInfo';

export class SuperWallDelegateMain extends SuperwallDelegate {
  async subscriptionStatusDidChange(): Promise<void> {
    const status = (await Superwall.shared.getSubscriptionStatus()).status;
    if (store.getState().auth.user.id) {
      identifyUserSuperwall(store.getState().auth.user.id, {
        plan: status === 'ACTIVE' ? 'premium' : 'free',
        subscription_status: status,
        subscription_type: 'superwall',
      });
    }
    store.dispatch(
      setSubscriptionStatus({
        status,
        isPremium: status === 'ACTIVE',
      }),
    );
  }

  handleSuperwallEvent(event: SuperwallEventInfo): void {
    // console.log('🚀 ~ MySuperwallDelegate ~ event:', event);
  }
  handleCustomPaywallAction(action: string): void {
    // console.log('🚀 ~ MySuperwallDelegate ~ action:', action);
  }
  willPresentPaywall(): void {}
  didPresentPaywall(): void {}
  willDismissPaywall(): void {}
  didDismissPaywall(): void {}
  handleLog(level: LogLevel, message: string): void {
    // console.log('🚀 ~ MySuperwallDelegate ~ level:', level);
    // console.log('🚀 ~ MySuperwallDelegate ~ message:', message);
  }
  paywallWillOpenURL(url: URL): void {
    // console.log('🚀 ~ MySuperwallDelegate ~ url:', url);
  }
  paywallWillOpenDeepLink(deepLink: URL): void {
    // console.log('🚀 ~ MySuperwallDelegate ~ deepLink:', deepLink);
  }
}
