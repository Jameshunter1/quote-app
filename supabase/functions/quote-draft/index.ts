// Optional Supabase Edge Function for AI quote drafts.
// Deploy with: supabase functions deploy quote-draft
// The mobile app calls EXPO_PUBLIC_AI_DRAFT_URL and falls back locally if this is missing.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const body = await req.json();
  const notes = String(body.notes ?? '');
  const photoCount = Number(body.photoCount ?? 0);
  const priceItems = Array.isArray(body.priceItems) ? body.priceItems : [];
  const apiKey = Deno.env.get('OPENAI_API_KEY');

  if (!apiKey) {
    return Response.json({
      source: 'local-fallback',
      transcript: notes,
      notes,
      lines: priceItems.slice(0, 3).map((item: { name: string; unit: string; defaultRateCents: number; category: string }) => ({
        name: item.name,
        unit: item.unit,
        quantity: 1,
        unitPriceCents: item.defaultRateCents,
        category: item.category,
      })),
    });
  }

  const prompt = `Draft a contractor quote as JSON with keys transcript, notes, and lines[{name,unit,quantity,unitPriceCents,category}].
Notes: ${notes}
Photo count: ${photoCount}
Price list: ${JSON.stringify(priceItems)}`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    return new Response('Upstream AI error', { status: 502 });
  }

  const data = await response.json();
  const parsed = JSON.parse(data.choices[0].message.content);
  return Response.json({ source: 'remote', ...parsed });
});
