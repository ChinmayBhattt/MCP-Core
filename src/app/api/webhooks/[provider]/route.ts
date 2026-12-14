import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { recordWebhookEvent } from '@/lib/db/store';

export async function POST(
  request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const rawBody = await request.text();

  if (provider === 'stripe') {
    const sig = request.headers.get('stripe-signature');
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!sig || !webhookSecret) {
      return NextResponse.json(
        { error: 'Missing stripe-signature header or STRIPE_WEBHOOK_SECRET' },
        { status: 400 }
      );
    }

    try {
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');
      const event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
      await recordWebhookEvent({
        integrationId: 'stripe',
        eventId: event.id,
        eventType: event.type,
        signatureVerified: true,
        payload: event as unknown as Record<string, unknown>,
      });
      return NextResponse.json({ received: true, eventId: event.id, type: event.type });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Invalid Stripe webhook signature' },
        { status: 400 }
      );
    }
  }

  if (provider === 'razorpay') {
    const sig = request.headers.get('x-razorpay-signature');
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!sig || !webhookSecret) {
      return NextResponse.json(
        { error: 'Missing x-razorpay-signature header or RAZORPAY_WEBHOOK_SECRET' },
        { status: 400 }
      );
    }

    const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    const valid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

    if (!valid) {
      return NextResponse.json({ error: 'Invalid Razorpay webhook signature' }, { status: 401 });
    }

    const payload = JSON.parse(rawBody) as { event?: string; payload?: Record<string, unknown> };
    const eventId = request.headers.get('x-razorpay-event-id') || crypto.randomUUID();
    await recordWebhookEvent({
      integrationId: 'razorpay',
      eventId,
      eventType: payload.event || 'unknown',
      signatureVerified: true,
      payload,
    });
    return NextResponse.json({ received: true, eventId, type: payload.event });
  }

  return NextResponse.json({ error: `Unsupported webhook provider: ${provider}` }, { status: 404 });
}
