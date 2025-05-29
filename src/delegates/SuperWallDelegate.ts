import {store} from '../store';
import Superwall from '@superwall/react-native-superwall';
import {LogLevel, SuperwallDelegate} from '@superwall/react-native-superwall';
import {
  identifyUserPackage,
  identifyUserSuperwall,
} from '../lib/useMarketingServiceHooks';
import {setSubscriptionStatus} from '../store/slices/subscriptionSlice';
import {SuperwallEventInfo} from '@superwall/react-native-superwall/lib/typescript/src/public/SuperwallEventInfo';
import PostHog from 'posthog-react-native';
import {POSTHOG_API_KEY, POSTHOG_HOST} from '../constants/API_KEYS';
import {AppEventsLogger} from 'react-native';
import appsFlyer from 'react-native-appsflyer';

export const posthog = new PostHog(POSTHOG_API_KEY, {
  host: POSTHOG_HOST,
});

export class SuperWallDelegateMain extends SuperwallDelegate {
  async subscriptionStatusDidChange(): Promise<void> {
    const status = (await Superwall.shared.getSubscriptionStatus()).status;
    if (store.getState().auth.user.id) {
      if (status === 'ACTIVE') {
        identifyUserSuperwall(store.getState().auth.user.id, {
          plan: status === 'ACTIVE' ? 'premium' : 'free',
          subscription_status: status,
          subscription_type: 'superwall',
        });
      } else {
        identifyUserSuperwall(store.getState().auth.user.id, {
          plan: 'free',
          subscription_status: status,
          subscription_type: 'superwall',
          plan_id: 'NONE',
          subscription_id: 'NONE',
          subscription_period: 'NONE',
        });
      }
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
    if (event.event.type === 'subscriptionStart') {
      if (!user?.id) {
        console.warn('Cannot track subscription_start: No user ID available');
        return;
      }
      const subscriptiondata = {
        plan_id:
          event.event.product?.period +
          '_' +
          (event.event.product?.price
            ? Math.floor(parseFloat(event.event.product.price)).toString()
            : '') +
          '_' +
          'a',
        subscription_id: event.event.product?.productIdentifier,
        subscription_period: event.event.product?.period,
        price: event.event.product?.price,
      };
      posthog.identify(user.id);
      posthog.capture('subscription_purchased', subscriptiondata);
      appsFlyer.logEvent('af_purchase', {
        af_revenue: subscriptiondata.price,
        af_currency: 'USD',
        plan: subscriptiondata.plan_id,
      });
      AppEventsLogger.logEvent('subscription_purchased', subscriptiondata);
      identifyUserPackage(store.getState().auth.user.id, subscriptiondata);
    }
  }
  handleCustomPaywallAction(action: string): void {}
  willPresentPaywall(): void {}
  didPresentPaywall(): void {}
  willDismissPaywall(): void {}
  didDismissPaywall(): void {}
  handleLog(level: LogLevel, message: string): void {}
  paywallWillOpenURL(url: URL): void {}
  paywallWillOpenDeepLink(deepLink: URL): void {}
}
