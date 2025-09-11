import {useEffect} from 'react';
import {Alert, Linking} from 'react-native';
import {supabase} from '../lib/supabase';
import {navigationRef} from '../navigators/navigationRef';

function parseFragment(fragment: string): Record<string, string> {
  return Object.fromEntries(
    fragment
      .replace(/^#/, '')
      .split('&')
      .map(kv => kv.split('=').map(decodeURIComponent)),
  );
}

async function handleUrl(url: string) {
  if (
    url.includes('type=magiclink') ||
    url.includes('access_token=') ||
    url.includes('error=access_denied') ||
    url.includes('join.boldnotes.ai/download')
  ) {
    if (
      url.includes('error=access_denied') &&
      url.includes('error_code=otp_expired')
    ) {
      Alert.alert(
        'Link Expired',
        'This login link has expired. Please request a new magic link.',
        [
          {
            text: 'OK',
            onPress: () => {
              if (navigationRef.current?.isReady()) {
                (navigationRef.current as any).navigate('Auth', {
                  screen: 'Login',
                });
              }
            },
          },
        ],
      );
      return;
    }

    let accessToken: string | null | undefined;
    let refreshToken: string | null | undefined;
    let expiresAt: string | null | undefined;

    try {
      const urlObj = new URL(url);
      const fragment = urlObj.hash.substring(1);
      const params = new URLSearchParams(fragment);
      accessToken = params.get('access_token');
      refreshToken = params.get('refresh_token');
      expiresAt = params.get('expires_at');
    } catch (_) {
      const hashIndex = url.indexOf('#');
      if (hashIndex !== -1) {
        const fragment = url.substring(hashIndex + 1);
        const pairs = fragment.split('&');
        for (const pair of pairs) {
          const [key, value] = pair.split('=');
          if (key === 'access_token') accessToken = decodeURIComponent(value);
          if (key === 'refresh_token') refreshToken = decodeURIComponent(value);
          if (key === 'expires_at') expiresAt = decodeURIComponent(value);
        }
      }
    }

    if (accessToken && refreshToken) {
      const {data, error} = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (error) {
        Alert.alert(
          'Authentication Error',
          `Failed to verify your login link: ${error.message}`,
        );
        return;
      }
      if (data.user) {
        if (navigationRef.current?.isReady()) {
          (navigationRef.current as any).navigate('Main', {
            screen: 'NotesList',
          });
        }
      } else {
        Alert.alert(
          'Authentication Error',
          'No user data received. Please try again.',
        );
      }
    } else {
      Alert.alert(
        'Authentication Error',
        'Invalid magic link format. Please try again.',
      );
    }
    return;
  }

  if (url.includes('type=signup')) {
    if (navigationRef.current?.isReady()) {
      (navigationRef.current as any).navigate('Auth', {screen: 'Login'});
    }
    return;
  }

  if (url.includes('type=recovery')) {
    const urlObject = new URL(url);
    const fragmentParams = parseFragment(urlObject.hash);
    const access_token = fragmentParams.access_token;
    const refresh_token = fragmentParams.refresh_token;
    if (navigationRef.current?.isReady()) {
      (navigationRef.current as any).navigate('Auth', {
        screen: 'NewPassword',
        params: {access_token, refresh_token},
      });
    }
  }
}

export function useMagicLinkAuth(): void {
  useEffect(() => {
    (async () => {
      try {
        const url = await Linking.getInitialURL();
        if (url) {
          await handleUrl(url);
        }
      } catch (error) {
        console.error('Error handling initial URL:', error);
      }
    })();
  }, []);

  useEffect(() => {
    const sub = Linking.addEventListener('url', async ({url}) => {
      try {
        await handleUrl(url);
      } catch (error: any) {
        console.error('❌ Error processing magic link:', error);
        console.error('❌ Error stack:', error.stack);
        console.error('❌ Error message:', error.message);
        Alert.alert(
          'Authentication Error',
          `Failed to process your login link: ${
            error.message || 'Unknown error'
          }`,
        );
      }
    });
    return () => sub.remove();
  }, []);
}
