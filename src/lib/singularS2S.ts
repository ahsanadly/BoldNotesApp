// src/lib/singularS2S.ts
// Example S2S (Server-to-Server) integration utilities for Singular

import {
  ensureCustomerIdForLoggedInUser,
  getCurrentCustomerId,
} from './singular';

/**
 * Get customer ID for S2S API calls
 * Use this when making server-to-server calls to Singular or your backend
 */
export async function getCustomerIdForS2S(): Promise<string | null> {
  try {
    const customerId = await getCurrentCustomerId();
    if (customerId) {
      console.log('Customer ID for S2S:', customerId);
      return customerId;
    } else {
      console.log('No customer ID available for S2S');
      return null;
    }
  } catch (error) {
    console.warn('Failed to get customer ID for S2S:', error);
    return null;
  }
}

/**
 * Example: Send S2S event to your backend
 * Your backend can then forward this to Singular's S2S API
 */
export async function sendS2SEvent(
  eventName: string,
  eventData: Record<string, any>,
): Promise<boolean> {
  try {
    const customerId = await getCustomerIdForS2S();

    if (!customerId) {
      console.warn('Cannot send S2S event: No customer ID available');
      return false;
    }

    // Example payload for your backend
    const s2sPayload = {
      customer_id: customerId,
      event_name: eventName,
      event_data: eventData,
      timestamp: new Date().toISOString(),
      platform: 'mobile',
    };

    console.log('S2S Event Payload:', s2sPayload);

    // TODO: Replace with your actual backend endpoint
    // const response = await fetch('https://your-backend.com/api/s2s/events', {
    //   method: 'POST',
    //   headers: {
    //     'Content-Type': 'application/json',
    //     'Authorization': 'Bearer YOUR_API_KEY',
    //   },
    //   body: JSON.stringify(s2sPayload),
    // });

    // return response.ok;

    // For now, just log the payload
    console.log('S2S event would be sent to backend:', s2sPayload);
    return true;
  } catch (error) {
    console.warn('Failed to send S2S event:', error);
    return false;
  }
}

/**
 * Example: Send S2S revenue event
 */
export async function sendS2SRevenue(
  amount: number,
  currency: string = 'USD',
  productId?: string,
): Promise<boolean> {
  return sendS2SEvent('revenue', {
    amount,
    currency,
    product_id: productId,
  });
}

/**
 * Ensure customer ID is set for a specific user (useful for S2S)
 */
export async function ensureCustomerIdForUser(userId: string): Promise<void> {
  await ensureCustomerIdForLoggedInUser(userId);
}
