import {AppState} from 'react-native';
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createClient} from '@supabase/supabase-js';

const supabaseUrl = 'https://hwdfktdtqtoketbohsuz.supabase.co';
const supabaseAnonKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh3ZGZrdGR0cXRva2V0Ym9oc3V6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDMzNzcyNDYsImV4cCI6MjA1ODk1MzI0Nn0.kT1rSE2hcIYx7S4TMmFXLiB5_1UL26Nz8siezWZVcME';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Tells Supabase Auth to continuously refresh the session automatically
// if the app is in the foreground. When this is added, you will continue
// to receive `onAuthStateChange` events with the `TOKEN_REFRESHED` or
// `SIGNED_OUT` event if the user's session is terminated. This should
// only be registered once.
AppState.addEventListener('change', state => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});

export const checkAuthStatus = async () => {
  const {
    data: {session},
    error,
  } = await supabase.auth.getSession();
  console.log('Current session status:', {
    hasSession: !!session,
    userId: session?.user?.id,
    error: error?.message,
  });
  return session;
};
