// =============================================================================
// Stripe Webhook Handler — Subscription State Sync
// =============================================================================
// Receives Stripe webhook events and syncs subscription lifecycle changes
// to the Supabase `subscriptions` table.
//
// Handled Events:
//   - customer.subscription.created   → Insert new subscription row
//   - customer.subscription.updated   → Update status, period dates, cancel state
//   - customer.subscription.deleted   → Mark as canceled
//   - invoice.payment_succeeded       → Confirm active state on renewal
//   - invoice.payment_failed          → Mark as past_due
//
// Security:
//   - Verifies Stripe webhook signature on every request.
//   - Uses Supabase service_role (admin) client to bypass RLS.
//
// PRD: Syncs active/past_due/canceled states [cite: 41].
//
// Compatibility: Stripe SDK v20+ (API version 2026-02-25.clover)
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createAdminClient } from '@/lib/supabase/client';
import type { SubscriptionPlan, SubscriptionStatus } from '@/lib/types/database';

// ─────────────────────────────────────────────────────────────────────────────
// Stripe Client (lazy — safe when keys are placeholder/missing)
// ─────────────────────────────────────────────────────────────────────────────

let _stripe: Stripe | null = null;

function getStripe(): Stripe {
  if (!_stripe) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key || key.startsWith('sk_test_your')) {
      throw new Error(
        'STRIPE_SECRET_KEY is not configured. Stripe webhooks are disabled.'
      );
    }
    _stripe = new Stripe(key, { apiVersion: '2026-02-25.clover' as any });
  }
  return _stripe;
}

function getWebhookSecret(): string {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || secret.startsWith('whsec_your')) {
    throw new Error(
      'STRIPE_WEBHOOK_SECRET is not configured. Stripe webhooks are disabled.'
    );
  }
  return secret;
}

// ─────────────────────────────────────────────────────────────────────────────
// Type Mapping Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Maps a Stripe subscription status string to our internal enum.
 * Stripe statuses: active, past_due, canceled, incomplete, trialing, paused, etc.
 */
function mapStripeStatus(stripeStatus: string): SubscriptionStatus {
  const statusMap: Record<string, SubscriptionStatus> = {
    active: 'active',
    past_due: 'past_due',
    canceled: 'canceled',
    incomplete: 'incomplete',
    trialing: 'trialing',
    paused: 'paused',
    incomplete_expired: 'canceled', // treat expired incomplete as canceled
    unpaid: 'past_due',            // treat unpaid as past_due
  };

  return statusMap[stripeStatus] ?? 'incomplete';
}

/**
 * Maps Stripe price interval to our subscription plan enum.
 */
function mapStripePlan(interval: string): SubscriptionPlan {
  return interval === 'year' ? 'yearly' : 'monthly';
}

/**
 * Extracts the Supabase user ID from a Stripe customer's metadata.
 * We store the user_id in Stripe customer metadata during checkout creation.
 */
async function getUserIdFromCustomer(
  customerId: string
): Promise<string | null> {
  try {
    const customer = (await getStripe().customers.retrieve(
      customerId
    )) as Stripe.Customer;

    return customer.metadata?.supabase_user_id ?? null;
  } catch {
    console.error(
      `[Webhook] Failed to retrieve Stripe customer: ${customerId}`
    );
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Event Handlers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Handles subscription creation — inserts a new row into `subscriptions`.
 *
 * Stripe SDK v20+: `current_period_start/end` are no longer on Subscription.
 * We use `start_date` for the start, and the invoice's `period_end` for the end.
 * As a fallback, we use the subscription's `start_date` for both.
 */
async function handleSubscriptionCreated(
  subscription: Stripe.Subscription
): Promise<void> {
  const supabase = createAdminClient();
  const userId = await getUserIdFromCustomer(subscription.customer as string);

  if (!userId) {
    console.error(
      `[Webhook] No user_id found for customer: ${subscription.customer}`
    );
    return;
  }

  // Determine plan from the first subscription item's price interval
  const interval = subscription.items.data[0]?.price?.recurring?.interval ?? 'month';

  // In Stripe v20+, period dates come from the subscription's start_date
  // and the latest invoice's period_end. We extract what's available.
  const periodStart = new Date(subscription.start_date * 1000).toISOString();
  const periodEnd = subscription.cancel_at
    ? new Date(subscription.cancel_at * 1000).toISOString()
    : periodStart; // Will be updated by invoice events

  const { error } = await supabase.from('subscriptions').upsert(
    {
      user_id: userId,
      stripe_customer_id: subscription.customer as string,
      stripe_subscription_id: subscription.id,
      status: mapStripeStatus(subscription.status),
      plan: mapStripePlan(interval),
      current_period_start: periodStart,
      current_period_end: periodEnd,
      cancel_at_period_end: subscription.cancel_at_period_end,
      canceled_at: subscription.canceled_at
        ? new Date(subscription.canceled_at * 1000).toISOString()
        : null,
    },
    { onConflict: 'stripe_subscription_id' }
  );

  if (error) {
    console.error(
      `[Webhook] Failed to upsert subscription: ${error.message}`
    );
    throw error;
  }

  console.log(
    `[Webhook] Subscription created/upserted: ${subscription.id} → ${subscription.status}`
  );
}

/**
 * Handles subscription updates — syncs status, period, and cancel state.
 */
async function handleSubscriptionUpdated(
  subscription: Stripe.Subscription
): Promise<void> {
  const supabase = createAdminClient();

  const interval = subscription.items.data[0]?.price?.recurring?.interval ?? 'month';

  const periodStart = new Date(subscription.start_date * 1000).toISOString();

  const { error } = await supabase
    .from('subscriptions')
    .update({
      status: mapStripeStatus(subscription.status),
      plan: mapStripePlan(interval),
      current_period_start: periodStart,
      cancel_at_period_end: subscription.cancel_at_period_end,
      canceled_at: subscription.canceled_at
        ? new Date(subscription.canceled_at * 1000).toISOString()
        : null,
    })
    .eq('stripe_subscription_id', subscription.id);

  if (error) {
    console.error(
      `[Webhook] Failed to update subscription: ${error.message}`
    );
    throw error;
  }

  console.log(
    `[Webhook] Subscription updated: ${subscription.id} → ${subscription.status}`
  );
}

/**
 * Handles subscription deletion — marks as canceled in our database.
 */
async function handleSubscriptionDeleted(
  subscription: Stripe.Subscription
): Promise<void> {
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('subscriptions')
    .update({
      status: 'canceled' as SubscriptionStatus,
      canceled_at: new Date().toISOString(),
    })
    .eq('stripe_subscription_id', subscription.id);

  if (error) {
    console.error(
      `[Webhook] Failed to cancel subscription: ${error.message}`
    );
    throw error;
  }

  console.log(`[Webhook] Subscription deleted/canceled: ${subscription.id}`);
}

/**
 * Handles successful invoice payment — confirms active subscription on renewal.
 * This catches the case where a past_due subscription is recovered.
 *
 * Stripe SDK v20+: `invoice.subscription` is replaced by `invoice.parent`.
 * We extract the subscription ID from parent.subscription_details.
 */
async function handleInvoicePaymentSucceeded(
  invoice: Stripe.Invoice
): Promise<void> {
  // Extract subscription ID from the parent field (Stripe v20+)
  const subscriptionId = extractSubscriptionId(invoice);
  if (!subscriptionId) return; // Not a subscription-related invoice

  const supabase = createAdminClient();

  // Also update the current period from invoice dates
  const updatePayload: Record<string, any> = {
    status: 'active' as SubscriptionStatus,
  };

  if (invoice.period_start) {
    updatePayload.current_period_start = new Date(
      invoice.period_start * 1000
    ).toISOString();
  }
  if (invoice.period_end) {
    updatePayload.current_period_end = new Date(
      invoice.period_end * 1000
    ).toISOString();
  }

  const { error } = await supabase
    .from('subscriptions')
    .update(updatePayload)
    .eq('stripe_subscription_id', subscriptionId);

  if (error) {
    console.error(
      `[Webhook] Failed to activate on payment success: ${error.message}`
    );
    throw error;
  }

  console.log(
    `[Webhook] Payment succeeded → subscription activated: ${subscriptionId}`
  );
}

/**
 * Handles failed invoice payment — marks subscription as past_due.
 * Stripe will continue retry attempts according to its billing settings.
 */
async function handleInvoicePaymentFailed(
  invoice: Stripe.Invoice
): Promise<void> {
  const subscriptionId = extractSubscriptionId(invoice);
  if (!subscriptionId) return;

  const supabase = createAdminClient();

  const { error } = await supabase
    .from('subscriptions')
    .update({
      status: 'past_due' as SubscriptionStatus,
    })
    .eq('stripe_subscription_id', subscriptionId);

  if (error) {
    console.error(
      `[Webhook] Failed to mark past_due on payment failure: ${error.message}`
    );
    throw error;
  }

  console.log(
    `[Webhook] Payment failed → subscription past_due: ${subscriptionId}`
  );
}

/**
 * Extracts the Stripe subscription ID from an Invoice.
 *
 * Stripe SDK v20+: The `subscription` field was removed from Invoice.
 * Instead, subscription info lives in `invoice.parent.subscription_details`.
 * We also fall back to checking `billing_reason` for subscription-related invoices.
 */
function extractSubscriptionId(invoice: Stripe.Invoice): string | null {
  // Try the new parent.subscription_details path (Stripe v20+)
  const parent = invoice.parent as any;
  if (parent?.subscription_details?.subscription) {
    const sub = parent.subscription_details.subscription;
    return typeof sub === 'string' ? sub : sub?.id ?? null;
  }

  // Check billing_reason to see if this is subscription-related
  const subReasons = [
    'subscription_create',
    'subscription_cycle',
    'subscription_update',
    'subscription_threshold',
  ];
  if (invoice.billing_reason && !subReasons.includes(invoice.billing_reason)) {
    return null; // Not subscription-related
  }

  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Route Handler (Next.js App Router)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/webhooks/stripe
 *
 * Receives Stripe webhook events, verifies the signature, and dispatches
 * to the appropriate handler.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  let event: Stripe.Event;

  // ── Step 1: Read raw body and verify signature ──────────────────────────
  try {
    const body = await request.text();
    const signature = request.headers.get('stripe-signature');

    if (!signature) {
      console.error('[Webhook] Missing stripe-signature header');
      return NextResponse.json(
        { error: 'Missing stripe-signature header' },
        { status: 400 }
      );
    }

    event = getStripe().webhooks.constructEvent(
      body,
      signature,
      getWebhookSecret()
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error(`[Webhook] Signature verification failed: ${message}`);
    return NextResponse.json(
      { error: `Webhook signature verification failed: ${message}` },
      { status: 400 }
    );
  }

  // ── Step 2: Dispatch to handler based on event type ─────────────────────
  try {
    switch (event.type) {
      case 'customer.subscription.created':
        await handleSubscriptionCreated(
          event.data.object as Stripe.Subscription
        );
        break;

      case 'customer.subscription.updated':
        await handleSubscriptionUpdated(
          event.data.object as Stripe.Subscription
        );
        break;

      case 'customer.subscription.deleted':
        await handleSubscriptionDeleted(
          event.data.object as Stripe.Subscription
        );
        break;

      case 'invoice.payment_succeeded':
        await handleInvoicePaymentSucceeded(
          event.data.object as Stripe.Invoice
        );
        break;

      case 'invoice.payment_failed':
        await handleInvoicePaymentFailed(
          event.data.object as Stripe.Invoice
        );
        break;

      default:
        // Unhandled event types are acknowledged but not processed.
        console.log(`[Webhook] Unhandled event type: ${event.type}`);
    }
  } catch (handlerError) {
    const message =
      handlerError instanceof Error ? handlerError.message : 'Handler error';
    console.error(`[Webhook] Handler failed for ${event.type}: ${message}`);

    // Return 500 so Stripe retries the webhook
    return NextResponse.json(
      { error: `Webhook handler failed: ${message}` },
      { status: 500 }
    );
  }

  // ── Step 3: Acknowledge receipt ─────────────────────────────────────────
  return NextResponse.json({ received: true }, { status: 200 });
}
