import {NativeModules, Platform} from 'react-native';

const {StoreReviewModule} = NativeModules;

export const requestReview = (): void => {
  console.log('requestReview called from JS');
  if (Platform.OS === 'ios') {
    console.log('Calling native requestReview');
    StoreReviewModule.requestReview();
  } else {
    console.log('Not iOS platform, skipping review request');
  }
};
