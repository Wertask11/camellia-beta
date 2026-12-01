import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PlusOffer } from '@/components/PlusOffer';
import type { Membership } from '@/lib/membership/model';
import '@/app/globals.css';
const calls: unknown[] = [];
Object.assign(window, { contractFixture: { calls } });
const nativeFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  if (input === '/api/camellia/checkout') {
    calls.push(JSON.parse(init?.body as string));
    return Response.json({ error: 'CONFIRMATION_REQUIRED' }, { status: 409 });
  }
  return nativeFetch(input, init);
};
const free: Membership = {
  billingMode: 'test',
  plan: 'free',
  paid: false,
  trial: false,
  checkoutReady: true,
  priceYen: 500,
  conversationOffer: {
    digest: 'a'.repeat(64),
    termsVersion: '2026-12-01',
    policy: {
      version: 'LOCAL_ONLY',
      dailyLimit: 32,
      historyMessages: 2,
      historyChars: 12,
    },
  },
};
function Fixture() {
  const [plan, setPlan] = useState(free),
    [open, setOpen] = useState(true);
  Object.assign(window, {
    updateContractFixture: () =>
      setPlan({
        ...free,
        conversationOffer: {
          ...free.conversationOffer!,
          digest: 'b'.repeat(64),
          policy: { ...free.conversationOffer!.policy, dailyLimit: 99 },
        },
      }),
  });
  return (
    <main>
      <button onClick={() => setOpen(true)}>案内を開く</button>
      {open && (
        <PlusOffer
          source="my"
          membership={plan}
          onClose={() => setOpen(false)}
          onTrack={() => {}}
        />
      )}
    </main>
  );
}
createRoot(document.getElementById('root')!).render(<Fixture />);
