import { NextRequest, NextResponse } from 'next/server';
import { Lead } from '@/types/crm';
import { dedupeLeadsByPhone, getLeadPhoneKey } from '@/lib/formatters';

let globalLeadsStore: Lead[] = [];

export async function GET() {
  globalLeadsStore = dedupeLeadsByPhone(globalLeadsStore);
  return NextResponse.json({
    success: true,
    leads: globalLeadsStore,
    count: globalLeadsStore.length,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.action === 'save_all' && Array.isArray(body.leads)) {
      globalLeadsStore = dedupeLeadsByPhone(body.leads);
      return NextResponse.json({ success: true, count: globalLeadsStore.length });
    }

    if (body.action === 'upsert_single' && body.lead) {
      const target = body.lead as Lead;
      const targetPhoneKey = getLeadPhoneKey(target.phone);
      const idx = globalLeadsStore.findIndex(l =>
        l.id === target.id || Boolean(targetPhoneKey && getLeadPhoneKey(l.phone) === targetPhoneKey)
      );
      if (idx >= 0) {
        globalLeadsStore[idx] = { ...globalLeadsStore[idx], ...target };
      } else {
        globalLeadsStore.unshift(target);
      }
      globalLeadsStore = dedupeLeadsByPhone(globalLeadsStore);
      return NextResponse.json({ success: true, lead: target });
    }

    if (body.action === 'bulk_upsert' && Array.isArray(body.leads)) {
      const beforeCount = globalLeadsStore.length;
      globalLeadsStore = dedupeLeadsByPhone([...body.leads, ...globalLeadsStore]);
      return NextResponse.json({ success: true, count: globalLeadsStore.length, added: Math.max(0, globalLeadsStore.length - beforeCount) });
    }

    if (body.action === 'delete' && body.leadId) {
      globalLeadsStore = globalLeadsStore.filter(l => l.id !== body.leadId);
      return NextResponse.json({ success: true, count: globalLeadsStore.length });
    }

    return NextResponse.json({ success: false, error: 'Invalid action' }, { status: 400 });
  } catch (error: unknown) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Lead operation failed' }, { status: 500 });
  }
}
