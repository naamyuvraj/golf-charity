// =============================================================================
// Checkout API Route — Creates Stripe Checkout session
// =============================================================================
// POST /api/checkout
// Body: { plan: 'monthly' | 'yearly' }
// Returns: { url: string } (Stripe Checkout URL) or error
// =============================================================================

import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;

// Price lookup — in production, use actual Stripe Price IDs
const PLAN_PRICES: Record<string, { amount: number; interval: string; name: string }> = {
  monthly: { amount: 999, interval: 'month', name: 'GolfCharity Monthly' },
  yearly: { amount: 8999, interval: 'year', name: 'GolfCharity Yearly' },
};

export async function POST(request: Request) {
  try {
    const { plan } = await request.json();

    if (!plan || !PLAN_PRICES[plan]) {
      return NextResponse.json({ error: 'Invalid plan.' }, { status: 400 });
    }

    // Check if Stripe is configured with real keys
    if (!STRIPE_SECRET_KEY || STRIPE_SECRET_KEY.includes('your-stripe-secret-key')) {
      return NextResponse.json(
        {
          error: 'Stripe is not configured yet. Please add your Stripe API keys to .env.local to enable subscriptions.',
          demo: true,
        },
        { status: 503 }
      );
    }

    // Get authenticated user
    const supabase = await createSupabaseServerClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Please sign in first.' }, { status: 401 });
    }

    // Dynamic import Stripe to avoid errors when key is placeholder
    const Stripe = (await import('stripe')).default;
    const stripe = new Stripe(STRIPE_SECRET_KEY);

    // Check if user already has a Stripe customer ID
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('id')
      .eq('id', user.id)
      .single();

    // Create or retrieve Stripe customer
    const { data: existingSub } = await supabase
      .from('subscriptions')
      .select('stripe_customer_id')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();

    let customerId = existingSub?.stripe_customer_id;

    if (!customerId) {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: { supabase_user_id: user.id },
      });
      customerId = customer.id;
    }

    // Create checkout session
    const planInfo = PLAN_PRICES[plan];
    const origin = request.headers.get('origin') || 'http://localhost:3000';

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      line_items: [
        {
          price_data: {
            currency: 'gbp',
            unit_amount: planInfo.amount,
            recurring: { interval: planInfo.interval as 'month' | 'year' },
            product_data: { name: planInfo.name },
          },
          quantity: 1,
        },
      ],
      success_url: `${origin}/dashboard?checkout=success`,
      cancel_url: `${origin}/subscribe?checkout=canceled`,
      subscription_data: {
        metadata: {
          supabase_user_id: user.id,
          plan: plan,
        },
      },
    });

    return NextResponse.json({ url: session.url });
  } catch (err: any) {
    console.error('Checkout error:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to create checkout session.' },
      { status: 500 }
    );
  }
}
