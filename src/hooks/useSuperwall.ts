// import {useCallback} from 'react';
// import Superwall from '@superwall/react-native-superwall';
// import {superwallPurchaseController} from '../utils/SuperwallPurchaseController';

// export const useSuperwall = () => {
//   const presentPaywall = useCallback(async (identifier: string) => {
//     try {
//       const result = await Superwall.present(identifier);
//       return result;
//     } catch (error) {
//       console.error('Paywall presentation error:', error);
//       throw error;
//     }
//   }, []);

//   const trackEvent = useCallback(
//     async (eventName: string, params?: Record<string, any>) => {
//       await Superwall.track(eventName, params);
//     },
//     [],
//   );

//   const identifyUser = useCallback(async (userId: string) => {
//     await Superwall.identify(userId);
//   }, []);

//   return {
//     presentPaywall,
//     trackEvent,
//     identifyUser,
//     handlePurchase: superwallPurchaseController.handlePurchase,
//     handleRestore: superwallPurchaseController.handleRestore,
//   };
// };
