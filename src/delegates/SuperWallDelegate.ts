// src/delegates/SuperWallDelegate.ts
import Superwall, {SuperwallDelegate} from '@superwall/react-native-superwall';
import {SuperwallEventInfo} from '@superwall/react-native-superwall/lib/typescript/src/public/SuperwallEventInfo';
import PostHog from 'posthog-react-native';
import {POSTHOG_API_KEY, POSTHOG_HOST} from '../constants/API_KEYS';
import {trackEvent, trackRevenue} from '../lib/singular';
import {identifyUserSuperWall} from '../lib/supabase';
import {
  identifyUserPackage,
  identifyUserSuperwall,
} from '../lib/useMarketingServiceHooks';
import {store} from '../store';
import {setSubscriptionStatus} from '../store/slices/subscriptionSlice';

export const posthog = new PostHog(POSTHOG_API_KEY, {host: POSTHOG_HOST});

export class SuperWallDelegateMain extends SuperwallDelegate {
  // Add these missing methods
  willRedeemLink(): void {}
  didRedeemLink(): void {}
  handleCustomPaywallAction(name: string): void {}
  willDismissPaywall(): void {}
  didDismissPaywall(): void {}
  willPresentPaywall(): void {}
  didPresentPaywall(): void {}
  willOpenDeepLink(url: string): void {}
  didOpenDeepLink(url: string): void {}
  paywallWillOpenURL(url: URL): void {}
  paywallWillOpenDeepLink(url: URL): void {}
  handleLog(
    level: any,
    scope: any,
    message: string,
    info?: any,
    error?: any,
  ): void {
    // Handle the log event properly
    if (error) {
      console.warn('SuperWall Error:', error);
    } else if (info) {
      console.log('SuperWall Info:', message, info);
    } else {
      console.log('SuperWall Log:', message);
    }
  }

  async subscriptionStatusDidChange(): Promise<void> {
    const status = (await Superwall.shared.getSubscriptionStatus()).status;
    const userId = store.getState().auth.user.id;
    if (userId) {
      if (status === 'ACTIVE') {
        identifyUserSuperwall(userId, {
          plan: 'premium',
          subscription_status: status,
          subscription_type: 'superwall',
        });
      } else {
        identifyUserSuperwall(userId, {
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
    if (!user?.id) return;

    if (event.event.type === 'freeTrialStart') {
      const price = event.event.product?.price;
      const period = event.event.product?.period;
      const currency = event.event.product?.currencyCode;
      const currencySymbol = event.event.product?.currencySymbol;
      const subscriptiondata = {
        plan_id: `${period}_${price ? Math.floor(price).toString() : ''}_a`,
        subscription_id: event.event.product?.productIdentifier || 'unknown',
        subscription_period: period || 'unknown',
        price: price || 0,
        currency: currency || 'USD',
        currency_symbol: currencySymbol || '$',
      };
      // Singular tracking for trial start
      trackEvent('trial_start', {
        product_id: subscriptiondata.subscription_id,
        plan: subscriptiondata.plan_id,
        period: subscriptiondata.subscription_period,
      });
      identifyUserSuperWall(user.id, user.email);
      posthog.identify(user.id);
      posthog.capture('free_trial_started', subscriptiondata);
      identifyUserPackage(user.id, subscriptiondata);
    }

    if (event.event.type === 'subscriptionStart') {
      const price = event.event.product?.price;
      const period = event.event.product?.period;
      const currency = event.event.product?.currencyCode;
      const currencySymbol = event.event.product?.currencySymbol;

      const subscriptiondata = {
        plan_id: `${period}_${price ? Math.floor(price).toString() : ''}_a`,
        subscription_id: event.event.product?.productIdentifier || 'unknown',
        subscription_period: period || 'unknown',
        price: price || 0,
        currency: currency || 'USD',
        currency_symbol: currencySymbol || '$',
      };
      // identify + product analytics (kept)
      identifyUserSuperWall(user.id, user.email);
      posthog.identify(user.id);
      posthog.capture('subscription_purchased', subscriptiondata);
      identifyUserPackage(user.id, subscriptiondata);

      // Singular tracking for purchase
      trackEvent('purchase', {
        revenue: subscriptiondata.price,
        currency: currency,
        plan: subscriptiondata.plan_id,
      });
      // Track revenue separately for Singular
      trackRevenue(
        subscriptiondata.price,
        currency || 'USD',
        subscriptiondata.subscription_id,
      );
    }
  }
}
