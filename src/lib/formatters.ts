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
 * Extract Seller Account status from lead custom fields (legacy fallback)
 */
export function getLeadSellerAccount(lead?: any | null): string | null {
  if (!lead) return null;
  const cf = lead.customFields || {};
  for (const [k, v] of Object.entries(cf)) {
    if (/seller.*account|account.*hai|seller_account/i.test(k) && typeof v === 'string' && v.trim()) {
      return v.trim();
    }
  }
  return null;
}

/**
 * Detects whether a lead originates from the New Sheet (new Rajasthan leads form)
 * New sheet ID: 1-oZ_qpWf62rCp2CINYBr_omy_3-sHPg1ak35F6MZVME
 * Form Name: "jhodpur ecom hub" / Campaign: "jhodpur leads ecom hub"
 * Identified by: sheetId, Jodhpur source, or new sheet question keys
 */
export function isNewSheetLead(lead?: any | null): boolean {
  if (!lead) return false;

  // 1. Explicit sheetId match
  if (lead.sheetId === '1-oZ_qpWf62rCp2CINYBr_omy_3-sHPg1ak35F6MZVME') {
    return true;
  }
  if (lead.sheetId && lead.sheetId !== '1-oZ_qpWf62rCp2CINYBr_omy_3-sHPg1ak35F6MZVME') {
    return false;
  }

  const cf = lead.customFields || {};
  const cfKeys = Object.keys(cf).join(' ').toLowerCase();

  // 2. If it has old Amazon archive questions, it belongs to the old sheet
  if (
    cfKeys.includes('amazon business') || 
    cfKeys.includes('gst registration') || 
    cfKeys.includes('currently selling on') ||
    cfKeys.includes('aap_kis_platform')
  ) {
    return false;
  }

  const src = (lead.source || '').toLowerCase();

  // 3. Old Amazon source
  if (src.includes('amazon') && !src.includes('jhodpur') && !src.includes('jodhpur')) {
    return false;
  }

  // 4. Jodhpur lead form from the new sheet
  if (src.includes('jhodpur') || src.includes('jodhpur')) {
    return true;
  }

  // 5. Questions unique to the new sheet
  if (
    cfKeys.includes('gst number') ||
    cfKeys.includes('gst_number') ||
    cfKeys.includes('plan to sell') ||
    cfKeys.includes('sell on or plan')
  ) {
    return true;
  }

  // 6. Test dummy leads from the new sheet
  if (typeof lead.id === 'string' && lead.id.startsWith('lead_sheet_98765432')) {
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

