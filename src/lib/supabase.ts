import AsyncStorage from '@react-native-async-storage/async-storage';
import {createClient} from '@supabase/supabase-js';
import Superwall from '@superwall/react-native-superwall';
import axios from 'axios';
import {AppState, Platform} from 'react-native';
import * as RNLocalize from 'react-native-localize';
import 'react-native-url-polyfill/auto';
import Showdown from 'showdown';
import {posthog} from '../delegates/SuperWallDelegate';
import {identifyUserStandalone} from './useMarketingServiceHooks';
const LOOPS_API_KEY = 'ab2eb47b91049737e6a50ccccb5ae399';
const supabaseUrl = 'https://hwdfktdtqtoketbohsuz.supabase.co';
const supabaseAnonKey =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh3ZGZrdGR0cXRva2V0Ym9oc3V6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDMzNzcyNDYsImV4cCI6MjA1ODk1MzI0Nn0.kT1rSE2hcIYx7S4TMmFXLiB5_1UL26Nz8siezWZVcME';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
  realtime: {
    timeout: 60000,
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
  try {
    const {
      data: {session},
      error,
    } = await supabase.auth.getSession();
    return session;
  } catch (error) {
    console.log('Error checking auth status:', error);
    return null;
  }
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
    if (response && response.data && response.data.success) {
      posthog.identify(userId);
      posthog.capture('signup_success', {
        email,
        userId,
      });
    }
    return response.data;
  } catch (error) {
    console.log('🚀 ~ addUserToLoops ~ response:', error);
  }
};

function convertMarkdownToStyledHtml(markdown) {
  const converter = new Showdown.Converter();
  let rawHtml = converter.makeHtml(markdown);

  // Inline style for headings with !important
  const headingStyle =
    'line-height:1.2 !important;margin-top:0 !important;margin-bottom:0 !important;';

  // Add inline styles to all heading tags
  rawHtml = rawHtml.replace(
    /<(h[1-6])(.*?)>/g,
    `<$1$2 style="${headingStyle}">`,
  );

  return rawHtml;
}

/**
 * Sends a recording notification email to the user via Loops.so
 * @param email User's email address
 * @param userId User's ID
 * @param recordingUrl URL to the recording
 * @param recordingTitle Optional title of the recording
 */
export async function sendNoteEmailWithLoops(
  userEmail: string,
  noteUrl: string,
  name: string,
  title: string,
  markdown: string,
) {
  try {
    const response = await axios.post(
      'https://app.loops.so/api/v1/transactional',
      {
        transactionalId: 'cma1o54za0alyindsnbl2xq9z',
        email: userEmail,
        dataVariables: {
          note_url: noteUrl,
          name: name,
          title: title,
          summary_markdown: convertMarkdownToStyledHtml(markdown),
        },
      },
      {
        headers: {
          Authorization: `Bearer ${LOOPS_API_KEY}`,
          'Content-Type': 'application/json',
        },
      },
    );
    console.log(
      'Recording notification email sent via Loops.so:',
      response.data,
    );
  } catch (error) {
    console.log(
      'Error sending recording notification email via Loops.so:',
      error.message,
      error.data,
    );
  }
}

export const identifyUserSuperWall = async (userId: string, email: string) => {
  await Superwall.shared.setUserAttributes({
    userId,
    email: email,
  });
  await Superwall.shared.identify({
    userId,
  });
};

supabase.auth.onAuthStateChange(async (event, session) => {
  if (event === 'SIGNED_IN' && session?.user.id) {
    try {
      await addUserToLoops(session.user.email!, session.user.id);
    } catch (error) {
      await identifyUserSuperWall(session.user.id, session.user.email!);
      const locales = RNLocalize.getLocales();
      const language = locales[0]?.languageTag;
      const country = RNLocalize.getCountry();
      identifyUserStandalone(session.user.id, {
        email: session.user.email,
        name: session.user.user_metadata?.name,
        signup_date: session.user.created_at,
        last_login: session.user.last_sign_in_at,
        device_type: Platform.OS,
        location: country,
        language: language,
      });
    }
  } else if (event === 'SIGNED_OUT') {
    try {
      // await supabase.auth.signOut();
      // await supabase.auth.setSession({
      //   access_token: '',
      //   refresh_token: '',
      // });
      console.log('User signed out, identities reset');
    } catch (error) {
      console.log('Error resetting user identities on sign out:', error);
    }
  }
});

// Fetch notes with proper field mapping
export const fetchNotesWithMeetingId = async (userId: string) => {
  try {
    const {data, error} = await supabase
      .from('notes')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', {ascending: false});

    if (error) {
      throw error;
    }

    // Map database fields to Note interface fields
    const notesWithMeetingId =
      data?.map(note => ({
        ...note,
        meetingId: note.meeting_id, // Map meeting_id to meetingId
        audio_url: note.audio_url,
        created_at: note.created_at,
        public_note: note.public_note,
      })) || [];

    return notesWithMeetingId;
  } catch (error) {
    console.error('Error fetching notes:', error);
    throw error;
  }
};
