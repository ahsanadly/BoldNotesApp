import Superwall, {
  PurchaseResult,
  RestorationResult,
} from '@superwall/react-native-superwall';
import {PurchaseController} from '@superwall/react-native-superwall';

Superwall.shared.subscriptionStatusEmitter.addListener('change', status => {
  console.log(
    '🚀 ~ MyPurchaseController ~ subscriptionStatusEmitter.addListener ~ status:',
    status,
  );
  switch (status.status) {
    case 'ACTIVE':
      break;
    default:
      break;
  }
});

export class MyPurchaseController extends PurchaseController {
  // 1
  async purchaseFromAppStore(productId: string): Promise<PurchaseResult> {
    console.log(
      '🚀 ~ MyPurchaseController ~ purchaseFromAppStore ~ productId:',
      productId,
    );

    // TODO
    // ----
    // Purchase via StoreKit, RevenueCat, Qonversion or however
    // you like and return a valid PurchaseResult
  }

  async purchaseFromGooglePlay(
    productId: string,
    basePlanId?: string,
    offerId?: string,
  ): Promise<PurchaseResult> {
    // TODO
    // ----
    // Purchase via Google Billing, RevenueCat, Qonversion or however
    // you like and return a valid PurchaseResult
  }

  // 2
  async restorePurchases(): Promise<RestorationResult> {
    // TODO
    // ----
    // Restore purchases and return true if successful.
  }
}
