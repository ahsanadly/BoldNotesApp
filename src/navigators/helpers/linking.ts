import {DefaultTheme, LinkingOptions, Theme} from '@react-navigation/native';
import {Linking} from 'react-native';

export const linking: LinkingOptions<any> = {
  prefixes: [
    'com.boldnotes.app://',
    'boldnotes://',
    'https://join.boldnotes.ai/download',
    'https://hwdfktdtqtoketbohsuz.supabase.co',
  ],
  config: {
    screens: {
      Auth: {
        screens: {
          Login: 'login',
          Signup: 'signup',
          ForgotPassword: 'reset-password',
          NewPassword: 'verify', // or reset-password/new-password
        },
      },
      Main: {
        screens: {
          NotesList: 'notes',
          Recording: 'recording',
          NoteView: 'note',
          Events: 'events',
        },
      },
    },
  },
  async getInitialURL() {
    const url = await Linking.getInitialURL();
    if (url != null) {
      return url;
    }
    return null;
  },
  subscribe(listener) {
    const linkingSubscription = Linking.addEventListener('url', ({url}) => {
      listener(url);
    });
    return () => {
      linkingSubscription.remove();
    };
  },
};

export const customNavigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    text: '#000000', // Set your desired text color
  },
};
