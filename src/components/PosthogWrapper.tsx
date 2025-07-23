import React from 'react';
import { PostHogProvider } from 'posthog-react-native';
import { POSTHOG_API_KEY, POSTHOG_HOST } from '../constants/API_KEYS';
import { navigationRef } from '../../App';

const PosthogWrapper = ({ children }: { children: React.ReactNode }) => (
    <PostHogProvider
        apiKey={POSTHOG_API_KEY}
        options={{ host: POSTHOG_HOST }}
        autocapture={{
            captureScreens: true,
            captureTouches: true,
            navigationRef: navigationRef,
        }}
    >
        {children}
    </PostHogProvider>
);

export default PosthogWrapper; 