import Superwall, {
  LogLevel,
  SuperwallDelegate,
} from '@superwall/react-native-superwall';
import {SuperwallEventInfo} from '@superwall/react-native-superwall/lib/typescript/src/public/SuperwallEventInfo';
import PostHog from 'posthog-react-native';
import appsFlyer from 'react-native-appsflyer';
import {POSTHOG_API_KEY, POSTHOG_HOST} from '../constants/API_KEYS';
import {identifyUserSuperWall} from '../lib/supabase';
import {
  identifyUserPackage,
  identifyUserSuperwall,
} from '../lib/useMarketingServiceHooks';
import {store} from '../store';
import {setSubscriptionStatus} from '../store/slices/subscriptionSlice';

export const posthog = new PostHog(POSTHOG_API_KEY, {
  host: POSTHOG_HOST,
});

export class SuperWallDelegateMain extends SuperwallDelegate {
  async subscriptionStatusDidChange(): Promise<void> {
    // console.log('🔍 SuperWall: subscriptionStatusDidChange called');
    const status = (await Superwall.shared.getSubscriptionStatus()).status;
    // console.log('🔍 SuperWall: Current subscription status:', status);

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
    console.log(
      '🚀 ~ SuperWallDelegateMain ~ handleSuperwallEvent ~ event:',
      event,
    );
    // console.log(
    //   '🔍 SuperWall: handleSuperwallEvent called with event:',
    //   event.event.type,
    // );

    // Add specific logging for configFail event
    if (event.event.type === 'configFail') {
      // console.log(
      //   '🚀 ~ SuperWallDelegateMain ~ handleSuperwallEvent ~ event.event:',
      //   event,
      // );
      // console.error('🔍 SuperWall: CONFIGURATION FAILED!');
      // console.error('🔍 SuperWall: Config fail details:', event.event);
      // console.error('🔍 SuperWall: This means paywalls cannot be displayed');
      // console.error(
      //   '🔍 SuperWall: Check your API key and network connectivity',
      // );
    }

    const user = store.getState().auth.user;
    if (event.event.type === 'freeTrialStart') {
      console.log(
        '🚀 ~ SuperWallDelegateMain ~ handleSuperwallEvent ~ event.event:',
        event.event,
      );
      if (!user?.id) {
        // console.warn('Cannot track subscription_start: No user ID available');
        return;
      }
      const price = event.event.product?.price;
      const period = event.event.product?.period;
      const currency = event.event.product?.currencyCode;
      const currencySymbol = event.event.product?.currencySymbol;
      const subscriptiondata = {
        plan_id:
          period +
          '_' +
          (price ? Math.floor(price).toString() : '') +
          '_' +
          'a',
        subscription_id: event.event.product?.productIdentifier || 'unknown',
        subscription_period: period || 'unknown',
        price: price || 0,
        currency: currency || 'USD',
        currency_symbol: currencySymbol || '$',
      };
      identifyUserSuperWall(store.getState().auth.user.id, user.email);
      posthog.identify(user.id);
      posthog.capture('free_trial_started', subscriptiondata);
      identifyUserPackage(store.getState().auth.user.id, subscriptiondata);
    }
    if (event.event.type === 'subscriptionStart') {
      console.log(
        '🚀 ~ SuperWallDelegateMain ~ handleSuperwallEvent ~ event.event:',
        event.event,
      );
      if (!user?.id) {
        // console.warn('Cannot track subscription_start: No user ID available');
        return;
      }
      const price = event.event.product?.price;
      const period = event.event.product?.period;
      const currency = event.event.product?.currencyCode;
      const currencySymbol = event.event.product?.currencySymbol;
      const subscriptiondata = {
        plan_id:
          period +
          '_' +
          (price ? Math.floor(price).toString() : '') +
          '_' +
          'a',
        subscription_id: event.event.product?.productIdentifier || 'unknown',
        subscription_period: period || 'unknown',
        price: price || 0,
        currency: currency || 'USD',
        currency_symbol: currencySymbol || '$',
      };
      identifyUserSuperWall(store.getState().auth.user.id, user.email);
      posthog.identify(user.id);
      posthog.capture('subscription_purchased', subscriptiondata);
      identifyUserPackage(store.getState().auth.user.id, subscriptiondata);
      appsFlyer.logEvent('af_purchase', {
        af_revenue: subscriptiondata.price,
        af_currency: currency,
        plan: subscriptiondata.plan_id,
      });
    }
  }

  handleCustomPaywallAction(action: string): void {
    // console.log(
    //   '🔍 SuperWall: handleCustomPaywallAction called with action:',
    //   action,
    // );
  }

  willPresentPaywall(): void {
    // console.log('🔍 SuperWall: willPresentPaywall called');
  }

  didPresentPaywall(): void {
    // console.log('🔍 SuperWall: didPresentPaywall called');
  }

  willDismissPaywall(): void {
    // console.log('🔍 SuperWall: willDismissPaywall called');
  }

  didDismissPaywall(): void {
    // console.log('🔍 SuperWall: didDismissPaywall called');
  }

  handleLog(level: LogLevel, message: string): void {
    // console.log(`🔍 SuperWall Log [${level}]:`, message);
  }

  paywallWillOpenURL(url: URL): void {
    // console.log('🔍 SuperWall: paywallWillOpenURL called with URL:', url);
  }

  paywallWillOpenDeepLink(deepLink: URL): void {
    // console.log(
    //   '🔍 SuperWall: paywallWillOpenDeepLink called with deepLink:',
    //   deepLink,
    // );
  }

  willRedeemLink(): void {
    // console.log('🔍 SuperWall: willRedeemLink called');
  }

  didRedeemLink(): void {
    // console.log('🔍 SuperWall: didRedeemLink called');
  }
}
