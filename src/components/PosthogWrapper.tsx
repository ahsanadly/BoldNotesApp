import {PostHogProvider} from 'posthog-react-native';
import React from 'react';
import {POSTHOG_API_KEY, POSTHOG_HOST} from '../constants/API_KEYS';
import {navigationRef} from '../navigators/navigationRef';

const PosthogWrapper = ({children}: {children: React.ReactNode}) => (
  <PostHogProvider
    apiKey={POSTHOG_API_KEY}
    options={{host: POSTHOG_HOST}}
    autocapture={{
      captureScreens: true,
      captureTouches: false,
      navigationRef: navigationRef,
    }}>
    {children}
  </PostHogProvider>
);

export default PosthogWrapper;
