import {AppState} from 'react-native';
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {createClient} from '@supabase/supabase-js';
import axios from 'axios';
import {identifyUserStandalone} from './useMarketingServiceHooks';
import Superwall from '@superwall/react-native-superwall';

const LOOPS_API_KEY = 'ab2eb47b91049737e6a50ccccb5ae399';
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

const addUserToLoops = async (email: string, userId: string) => {
  try {
    const response = await axios.post(
      'https://app.loops.so/api/v1/contacts/create',
      {
        email,
        userId,
      },
      {
        headers: {
          Authorization: `Bearer ${LOOPS_API_KEY}`,
        },
      },
    );
    console.log('User added to Loops.so:', response.data);
    return response.data;
  } catch (error) {
    console.log('Error adding user to Loops.so:', error);
    throw error;
  }
};

const identifyUserSuperWall = async (userId: string) => {
  await Superwall.shared.identify({
    userId,
    options: {
      restorePaywallAssignments: true,
    },
  });
};

supabase.auth.onAuthStateChange(async (event, session) => {
  if (event === 'SIGNED_IN' && session?.user) {
    try {
      await addUserToLoops(session.user.email!, session.user.id);
      await identifyUserSuperWall(session.user.id);
      identifyUserStandalone(session.user.id, {
        email: session.user.email,
        name: session.user.user_metadata.name,
      });
    } catch (error) {
      console.log('Failed to add user to Loops.so:', error);
    }
  }
});
