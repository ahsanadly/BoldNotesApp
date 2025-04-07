// import Superwall from '@superwall/react-native-superwall';

// export const checkAndShowPaywall = async (notesCount: number) => {
//   if (notesCount >= 2) {
//     try {
//       const result = await Superwall.register('premium_notes', {
//         customParameters: {
//           current_notes_count: notesCount,
//         },
//       });

//       switch (result.type) {
//         case 'success':
//           // User successfully purchased
//           return true;
//         case 'cancelled':
//           // User cancelled the purchase
//           return false;
//         case 'failure':
//           // Purchase failed
//           console.error('Purchase failed:', result.error);
//           return false;
//         case 'restored':
//           // Purchase was restored
//           return true;
//       }
//     } catch (error) {
//       console.error('Error showing paywall:', error);
//       return false;
//     }
//   }
//   return true; // Allow if under 2 notes
// };
