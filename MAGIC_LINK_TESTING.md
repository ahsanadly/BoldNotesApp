# Magic Link Authentication Testing Guide

## Overview

The BoldNotes app now supports magic link authentication, allowing users to sign in by clicking a link sent to their email address.

## How It Works

### 1. User Requests Magic Link

- User enters their email address on the login screen
- User clicks "Login with Magic Link" button
- App sends a magic link to the user's email via Supabase

### 2. Magic Link Email

- User receives an email with a magic link
- The link format is: `com.boldnotes.app://#access_token=TOKEN&refresh_token=TOKEN&expires_at=TIMESTAMP&type=magiclink`

### 3. User Clicks Magic Link

- User clicks the magic link in their email
- The link opens the BoldNotes app via deep link
- App automatically verifies the token and signs the user in
- User is redirected to the main app (NotesList screen)

## Testing Steps

### Prerequisites

1. Make sure you have the latest version of the app installed
2. Ensure you have a valid email address
3. Make sure the app is properly configured with Supabase

### Test Flow

1. **Open the App**

   - Launch the BoldNotes app
   - Navigate to the Login screen

2. **Request Magic Link**

   - Enter your email address
   - Click "Login with Magic Link" button
   - You should see a success message: "Magic Link Sent! Check your email and click the link to sign in."

3. **Check Email**

   - Open your email client
   - Look for an email from Supabase with subject "Confirm your signup"
   - The email contains a magic link

4. **Click Magic Link**
   - Click the magic link in the email
   - The link should open the BoldNotes app
   - You should be automatically signed in and redirected to the NotesList screen

### Expected Behavior

- **Success**: User is automatically signed in and navigated to the main app
- **Error Handling**: If there's an error, an alert is shown with the error message
- **Loading States**: The app shows loading indicators during the process
- **Analytics**: Events are tracked in PostHog for analytics

## Technical Implementation

### Deep Link Configuration

- URL Scheme: `com.boldnotes.app://`
- Supported prefixes: `com.boldnotes.app://`, `https://boldnotes.com`, `https://hwdfktdtqtoketbohsuz.supabase.co`

### Authentication Flow

1. `signInWithOtp()` - Sends magic link email
2. Deep link handling - Processes incoming magic link URLs
3. `verifyOtp()` - Verifies the magic link token
4. Auth state change - Updates Redux state and navigates user

### Error Handling

- Invalid email format
- Network errors
- Invalid or expired tokens
- User-friendly error messages

## Troubleshooting

### Common Issues

1. **Magic link doesn't open the app**

   - Check that the deep link scheme is properly configured
   - Verify the app is installed on the device
   - Check iOS/Android deep link configuration

2. **Authentication fails**

   - Check Supabase configuration
   - Verify the token hasn't expired
   - Check network connectivity

3. **App doesn't navigate after authentication**
   - Check Redux state management
   - Verify auth state change listener is working
   - Check navigation configuration

### Debug Logs

The app logs important events with emojis:

- 🔗 Deep link received
- 🔐 Magic link received, processing authentication
- ✅ Magic link authentication successful
- ❌ Magic link verification failed

## Security Considerations

- Magic links expire after a certain time (configured in Supabase)
- Tokens are single-use
- HTTPS is required for production
- Email verification is enforced

## Future Enhancements

- Add biometric authentication option
- Implement passwordless signup flow
- Add magic link expiration warnings
- Improve error messages and user feedback
