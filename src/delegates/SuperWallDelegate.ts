import {store} from '../store';
import Superwall from '@superwall/react-native-superwall';
import {LogLevel, SuperwallDelegate} from '@superwall/react-native-superwall';
import {identifyUserSuperwall} from '../lib/useMarketingServiceHooks';
import {setSubscriptionStatus} from '../store/slices/subscriptionSlice';
import {SuperwallEventInfo} from '@superwall/react-native-superwall/lib/typescript/src/public/SuperwallEventInfo';
import {CustomerIO} from 'customerio-reactnative';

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
    const user = store.getState().auth.user;
    // CustomerIO.track(event.event.type, {
    //   user_id: user?.id,
    // });
    console.log('**********', event);
    if (event.event.type === 'subscriptionStart') {
      console.log('**********', event);
      CustomerIO.track('subscription_start', {
        user_id: user?.id,
      });
      CustomerIO.setProfileAttributes({
        plan_id:
          event.event.product?.period +
          '_' +
          event.event.product?.price +
          '_' +
          'a',
        subscription_id: event.event.product?.productIdentifier,
        subscription_period: event.event.product?.period,
      });
    }
  }
  handleCustomPaywallAction(action: string): void {
    // console.log(
    //   '🚀 ~ SuperWallDelegateMain ~ handleCustomPaywallAction ~ action:',
    //   action,
    // );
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
