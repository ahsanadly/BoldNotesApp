import {AuthConfiguration, refresh} from 'react-native-app-auth';

// Centralized Google OAuth config for refreshes
export const googleAuthConfig: AuthConfiguration = {
  issuer: 'https://accounts.google.com',
  clientId:
    '215714373326-o12tbmv9gqmt50dud0rlrr80g17qgau8.apps.googleusercontent.com',
  redirectUrl: 'com.boldnotes.app:/oauthredirect',
  scopes: [
    'openid',
    'profile',
    'email',
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/meetings.space.readonly',
    'https://www.googleapis.com/auth/drive.meet.readonly',
    'https://www.googleapis.com/auth/calendar.events.readonly',
  ],
  useNonce: false,
  additionalParameters: {
    access_type: 'offline',
    prompt: 'consent',
  },
};

export async function refreshGoogleToken(refreshToken: string) {
  return await refresh(googleAuthConfig, {refreshToken});
}
