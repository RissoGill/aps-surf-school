import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { allowedMonth, canCreate, months, monthNumber, paymentYear, samePlan } from './rules.ts';

const schema = z.object({
  userId: z.string().trim().min(1).max(100),
  athleteId: z.string().trim().min(1).max(100),
  seasonStart: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  planType: z.enum(['month', 'pack1', 'pack5', 'pack10', 'daily']).nullable(),
});
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ ok: false, code: 'invalid' }, 405);
  try {
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ ok: false, code: 'invalid' }, 400);
    const { userId, athleteId, seasonStart, month, planType } = parsed.data;
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return json({ ok: false, code: 'unavailable' }, 503);
    const db = createClient(url, key);
    // Preserve this project's existing legacy admin verification; never trust the submitted role.
    const admin = await db.from('users').select('admin_role').eq('admin_id', userId).limit(10000).maybeSingle();
    if (admin.error || !admin.data || !canCreate(admin.data.admin_role)) return json({ ok: false, code: 'forbidden' }, 403);
    const athlete = await db.from('atletas').select('surf_level').eq('athlete_id', athleteId).limit(10000).maybeSingle();
    if (athlete.error) throw athlete.error;
    if (!athlete.data) return json({ ok: false, code: 'invalid' }, 400);
    if (!allowedMonth(athlete.data.surf_level, month)) return json({ ok: false, code: 'learning' }, 400);
    const year = paymentYear(seasonStart, month);
    // Retry primary-key collisions if another writer allocated a PAY number concurrently.
    for (let attempt = 0; attempt < 3; attempt++) {
      for (let offset = 0; ; offset += 1000) {
        const existing = await db.from('payments').select('month, plan_type')
          .eq('athlete_id', athleteId).eq('year', year).order('payment_id').range(offset, offset + 999);
        if (existing.error) throw existing.error;
        if (existing.data?.some(p => monthNumber(p.month) === month && samePlan(p.plan_type, planType))) {
          return json({ ok: false, code: 'duplicate' }, 409);
        }
        if (!existing.data || existing.data.length < 1000) break;
      }
      let max = 0;
      for (let offset = 0; ; offset += 1000) {
        const ids = await db.from('payments').select('payment_id').order('payment_id').range(offset, offset + 999);
        if (ids.error) throw ids.error;
        for (const p of ids.data || []) {
          if (/^PAY\d+$/.test(p.payment_id)) max = Math.max(max, Number(p.payment_id.slice(3)));
        }
        if (!ids.data || ids.data.length < 1000) break;
      }
      const paymentId = `PAY${String(max + 1).padStart(4, '0')}`;
      const result = await db.from('payments').insert({
        payment_id: paymentId, athlete_id: athleteId, month: months[month - 1], year,
        plan_type: planType, amount_due: 0, amount_paid: 0, status: 'Unpaid',
      });
      if (!result.error) return json({ ok: true, paymentId });
      if (result.error.code !== '23505') throw result.error;
    }
    return json({ ok: false, code: 'unavailable' }, 409);
  } catch (error) {
    console.error('create-payment failed', error);
    return json({ ok: false, code: 'unavailable' }, 500);
  }
});