import type { Lead } from '@/types/crm';

/**
 * Safe date formatters that avoid SSR / Client hydration mismatches
 */

export function formatDateSafe(isoString?: string | null): string {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '-';
    
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const day = String(d.getDate()).padStart(2, '0');
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    
    return `${day} ${month} ${year}`;
  } catch {
    return '-';
  }
}

export function formatDateTimeSafe(isoString?: string | null): string {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '-';
    
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const day = String(d.getDate()).padStart(2, '0');
    const month = months[d.getMonth()];
    
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 should be 12
    const strHours = String(hours).padStart(2, '0');

    return `${day} ${month}, ${strHours}:${minutes} ${ampm}`;
  } catch {
    return '-';
  }
}

export function formatTimeOnly(isoString?: string | null): string {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '-';
    
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const strHours = String(hours).padStart(2, '0');

    return `${strHours}:${minutes} ${ampm}`;
  } catch {
    return '-';
  }
}

// Returns how old a lead is as a readable string e.g. "Aaj", "3 din pehle", "2 mahine pehle"
export function getLeadAgeSafe(isoString?: string | null): string {
  if (!isoString) return '';
  try {
    const created = new Date(isoString);
    if (isNaN(created.getTime())) return '';
    const now = new Date();
    const diffMs = now.getTime() - created.getTime();
    if (diffMs < 0) return '';

    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffWeeks = Math.floor(diffDays / 7);
    const diffMonths = Math.floor(diffDays / 30);

    if (diffMins < 60) return diffMins <= 1 ? 'Abhi aaya' : `${diffMins} min pehle`;
    if (diffHours < 24) return `${diffHours} ghante pehle`;
    if (diffDays === 1) return 'Kal aaya';
    if (diffDays < 7) return `${diffDays} din pehle`;
    if (diffWeeks < 5) return `${diffWeeks} hafte pehle`;
    if (diffMonths < 12) return `${diffMonths} mahine pehle`;
    const years = Math.floor(diffMonths / 12);
    return `${years} saal pehle`;
  } catch {
    return '';
  }
}

/**
 * Checks whether a given lead is assigned to the specified user/staff member.
 * Safe, flexible, case-insensitive comparison across UID, Email, and Name.
 */
export function isLeadAssignedToUser(lead?: any | null, user?: any | null): boolean {
  if (!user || !lead) return false;
  if (user.role === 'admin') return true;

  const cleanUid = (user.uid || '').toLowerCase().trim();
  const cleanEmail = (user.email || '').toLowerCase().trim();
  const cleanName = (user.name || '').toLowerCase().trim();

  const assignedTo = (lead.assignedTo || '').toLowerCase().trim();
  const assignedToName = (lead.assignedToName || '').toLowerCase().trim();

  if (!assignedTo && !assignedToName) return false;

  return Boolean(
    (cleanUid && assignedTo === cleanUid) ||
    (cleanEmail && (assignedTo === cleanEmail || assignedToName === cleanEmail)) ||
    (cleanName && (
      assignedToName === cleanName || 
      assignedTo === cleanName || 
      assignedToName.includes(cleanName) || 
      cleanName.includes(assignedToName)
    ))
  );
}

/**
 * Filter out technical ad network metadata columns while keeping actual user form questions
 * (e.g., keeps "Aap Kis Platform Par Selling Shuru Karna Chahte Hain", discards FB "platform" column)
 */
export function isAdMetadata(key: string): boolean {
  const trimmed = (key || '').trim().toLowerCase();
  // Exact technical columns
  if (/^(platform|is_organic|inbox_url|retailer_item_id|page_id|page_name|lead_status|ad_id|adset_id|campaign_id|form_id)$/i.test(trimmed)) {
    return true;
  }
  // Compound ad column headers (e.g. ad_name, campaign_name, etc.)
  if (/^(ad|adset|campaign|form)\s*name$/i.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Extract Platform information from lead custom fields or source
 */
export function getLeadPlatform(lead?: any | null): string | null {
  if (!lead) return null;
  const cf = lead.customFields || {};
  for (const [k, v] of Object.entries(cf)) {
    if (/platform|sell\s*on|plan\s*to\s*sell|selling.*shuru|shuru.*karna|selling.*start/i.test(k) && typeof v === 'string' && v.trim()) {
      return v.trim();
    }
  }
  if (lead.source && /amazon|flipkart|meesho|myntra|shopify|etsy/i.test(lead.source)) {
    return lead.source;
  }
  return null;
}

/**
 * Extract GST Registration status from lead custom fields
 */
export function getLeadGstStatus(lead?: any | null): string | null {
  if (!lead) return null;
  const cf = lead.customFields || {};
  for (const [k, v] of Object.entries(cf)) {
    if (/gst/i.test(k) && typeof v === 'string' && v.trim()) {
      return v.trim();
    }
  }
  return null;
}

/**
 * Extract Rajasthan location status from lead custom fields
 */
export function getLeadRajasthanStatus(lead?: any | null): string | null {
  if (!lead) return null;
  const cf = lead.customFields || {};
  for (const [k, v] of Object.entries(cf)) {
    if (/rajasthan/i.test(k) && typeof v === 'string' && v.trim()) {
      return v.trim();
    }
  }
  return null;
}

/**
 * Extract Flipkart / Seller Account status from lead custom fields
 */
export function getLeadSellerAccount(lead?: any | null): string | null {
  if (!lead) return null;
  const cf = lead.customFields || {};
  for (const [k, v] of Object.entries(cf)) {
    if (/flipkart.*seller|seller.*account|account.*hai|seller_account/i.test(k) && typeof v === 'string' && v.trim()) {
      return v.trim();
    }
  }
  return null;
}

/**
 * Detects whether a lead originates from the active Flipkart Seller Google Sheet
 * Active sheet ID: 1IknloStvr9tK1G3V2X6sPVZNjiSqU7S8h1tKZTGKH8s
 * Form Name: "flipkart"
 */
export function isNewSheetLead(lead?: any | null): boolean {
  if (!lead) return false;

  // 1. Explicit sheetId match
  if (lead.sheetId === '1IknloStvr9tK1G3V2X6sPVZNjiSqU7S8h1tKZTGKH8s') {
    return true;
  }
  if (lead.sheetId && lead.sheetId !== '1IknloStvr9tK1G3V2X6sPVZNjiSqU7S8h1tKZTGKH8s') {
    return false;
  }

  const cf = lead.customFields || {};
  const cfKeys = Object.keys(cf).join(' ').toLowerCase();

  // 2. Questions unique to the new Flipkart sheet
  if (cfKeys.includes('flipkart seller account')) {
    return true;
  }

  const src = (lead.source || '').toLowerCase();

  // 3. Old Jodhpur / Amazon sheets are explicitly excluded
  if (src.includes('jhodpur') || src.includes('jodhpur') || src.includes('amazon')) {
    return false;
  }

  // 4. Flipkart source from the active sheet
  if (src.includes('flipkart')) {
    return true;
  }

  return false;
}

/**
 * Detects whether a lead originates from the Old Sheet (Amazon Seller Lead Form archive)
 */
export function isOldSheetLead(lead?: any | null): boolean {
  if (!lead) return false;
  return !isNewSheetLead(lead);
}

/** Reject known test/demo records before they enter or rehydrate into the CRM. */
export function isFakeLead(lead?: Partial<Lead> | null): boolean {
  if (!lead) return true;

  const identity = [lead.name, lead.phone, lead.email, lead.source]
    .filter(Boolean)
    .join(' ');
  const customFieldValues = Object.values(lead.customFields || {}).join(' ');
  if (/<test lead: dummy data|test\s*lead|dummy\s*(lead|data)|test@meta\.com|demo client|test client/i.test(`${identity} ${customFieldValues}`)) {
    return true;
  }

  const digits = String(lead.phone || '').replace(/\D/g, '');
  const last10 = digits.slice(-10);
  if (last10.length === 10) {
    if (/^(\d)\1{9}$/.test(last10) || /^98765432\d{2}$/.test(last10)) return true;
    const values = [...last10].map(Number);
    const ascending = values.every((digit, index) => digit === (values[0] + index) % 10);
    const descending = values.every((digit, index) => digit === (values[0] - index + 10) % 10);
    if (ascending || descending) return true;
  }

  return false;
}

export function getLeadPhoneKey(phone?: string | null): string {
  const digits = (phone || '').replace(/\D/g, '');
  return digits.length >= 8 ? digits.slice(-10) : '';
}

/** Collapse duplicate phone records while retaining the record with the most staff work. */
export function dedupeLeadsByPhone(leads: Lead[]): Lead[] {
  const priority: Record<string, number> = {
    won: 7, interested: 6, followup: 5, contacted: 4,
    call_not_picked: 3, not_interested: 2, new: 1,
  };
  const byKey = new Map<string, Lead>();

  for (const lead of leads) {
    if (isFakeLead(lead)) continue;
    const key = getLeadPhoneKey(lead.phone) || `id:${lead.id}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, lead);
      continue;
    }

    const leadCalls = lead.totalCallsCount || 0;
    const existingCalls = existing.totalCallsCount || 0;
    const leadTime = new Date(lead.updatedAt || lead.createdAt || 0).getTime();
    const existingTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime();
    const useLead = leadCalls > existingCalls ||
      (leadCalls === existingCalls && (priority[lead.status] || 1) > (priority[existing.status] || 1)) ||
      (leadCalls === existingCalls && (priority[lead.status] || 1) === (priority[existing.status] || 1) && leadTime > existingTime);
    const preferred = useLead ? lead : existing;
    const other = useLead ? existing : lead;

    byKey.set(key, {
      ...other,
      ...preferred,
      id: lead.id.startsWith('lead_sheet_') ? lead.id : (existing.id.startsWith('lead_sheet_') ? existing.id : preferred.id),
      name: preferred.name && !/^(client|lead\s*#)/i.test(preferred.name) ? preferred.name : other.name,
      phone: preferred.phone || other.phone,
      email: preferred.email || other.email,
      totalCallsCount: Math.max(leadCalls, existingCalls),
      assignedTo: preferred.assignedTo || other.assignedTo || null,
      assignedToName: preferred.assignedToName || other.assignedToName,
      customFields: { ...(other.customFields || {}), ...(preferred.customFields || {}) },
      lastCallAt: preferred.lastCallAt || other.lastCallAt,
      lastCallOutcome: preferred.lastCallOutcome || other.lastCallOutcome,
      lastCallNotes: preferred.lastCallNotes || other.lastCallNotes,
      nextFollowUpDate: preferred.nextFollowUpDate || other.nextFollowUpDate,
      followUpNotes: preferred.followUpNotes || other.followUpNotes,
      dealValue: Math.max(lead.dealValue || 0, existing.dealValue || 0) || undefined,
    });
  }

  return Array.from(byKey.values());
}
