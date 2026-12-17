import { NextRequest, NextResponse } from 'next/server';

// Standardize phone number for clean storage & matching
function normalizePhone(raw: string): string {
  if (!raw) return '';
  if (/test\s*lead|dummy/i.test(raw)) return '';
  const digits = raw.replace(/^p:/i, '').replace(/[^0-9+]/g, '').trim();
  const digitsOnly = digits.replace(/\D/g, '');
  
  if (digitsOnly.length === 10) {
    return `+91${digitsOnly}`;
  }
  if (digitsOnly.length === 11 && digitsOnly.startsWith('0')) {
    return `+91${digitsOnly.slice(1)}`;
  }
  if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
    return `+${digitsOnly}`;
  }
  if (digitsOnly.length >= 10) {
    return digits.startsWith('+') ? digits : `+${digits}`;
  }
  return '';
}

function getPhoneKey(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length >= 10) {
    return digits.slice(-10);
  }
  return digits || phone;
}

// Strict check to discard fake, invalid, or test numbers
function isValidRealPhone(phone: string): boolean {
  if (!phone) return false;
  if (/test\s*lead|dummy/i.test(phone)) return true; // Support Meta Lead Ads test leads
  const digits = phone.replace(/\D/g, '');
  const last10 = digits.length >= 10 ? digits.slice(-10) : digits;
  if (last10.length !== 10) return false;
  // Valid Indian mobile numbers start with 6, 7, 8, or 9
  if (!/^[6-9]\d{9}$/.test(last10)) return false;
  // Discard all identical digits (e.g., 9999999999, 0000000000)
  if (/^(\d)\1{9}$/.test(last10)) return false;
  // Discard obvious sequences
  if (last10 === '1234567890' || last10 === '0123456789' || last10 === '9876543210') return false;
  return true;
}

// RFC-4180 compliant CSV parser supporting multiline cells and escaped quotes
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentField += '"';
        i++; // skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++; // skip \n in \r\n
      }
      currentRow.push(currentField.trim());
      if (currentRow.some(field => field.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some(field => field.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const spreadsheetId = body.spreadsheetId || '1IknloStvr9tK1G3V2X6sPVZNjiSqU7S8h1tKZTGKH8s';
    const sheetName = body.sheetName || 'Sheet1';
    const apiKey = body.apiKey;

    let rows: string[][] = [];

    // Try GViz CSV export first (supports tab names), then standard export
    const candidateUrls = [
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`,
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv`
    ];

    let lastError: Error | null = null;
    let fetched = false;

    if (spreadsheetId && apiKey) {
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetName)}?key=${apiKey}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        rows = data.values || [];
        fetched = true;
      }
    }

    if (!fetched) {
      for (const url of candidateUrls) {
        try {
          const res = await fetch(url, { cache: 'no-store' });
          if (res.ok) {
            const csvText = await res.text();
            if (csvText && !csvText.includes('<!DOCTYPE html>')) {
              rows = parseCSV(csvText);
              if (rows.length >= 2) {
                fetched = true;
                break;
              }
            }
          }
        } catch (e: any) {
          lastError = e;
        }
      }
    }

    if (rows.length < 2) {
      return NextResponse.json({
        success: true,
        leads: [],
        count: 0,
        message: 'No data rows found in Google Sheet.'
      });
    }

    const rawHeaders = rows[0].map(h => (h || '').trim());
    
    // Identify Column Indices
    let nameIdx = rawHeaders.findIndex(h => /^full_name$/i.test(h));
    if (nameIdx === -1) {
      nameIdx = rawHeaders.findIndex(h => /full_name|client_name|customer_name/i.test(h));
    }
    if (nameIdx === -1) {
      nameIdx = rawHeaders.findIndex(h => /^name$/i.test(h) || (!/ad_name|form_name|campaign_name|adset_name/i.test(h) && /name/i.test(h)));
    }

    const phoneIdx = rawHeaders.findIndex(h => /^phone$/i.test(h) || /^number$/i.test(h) || /phone_number|mobile|contact|tel|whatsapp/i.test(h));
    const emailIdx = rawHeaders.findIndex(h => /^email$/i.test(h) || /email|mail/i.test(h));
    
    const formNameIdx = rawHeaders.findIndex(h => /^form_name$/i.test(h.trim()));
    const campaignNameIdx = rawHeaders.findIndex(h => /^campaign_name$/i.test(h.trim()));
    const adNameIdx = rawHeaders.findIndex(h => /^ad_name$/i.test(h.trim()));
    const sourceIdx = rawHeaders.findIndex(h => /^source$/i.test(h.trim()));
    
    const assignedIdx = rawHeaders.findIndex(h => /assigned\s*to/i.test(h));
    const timeIdx = rawHeaders.findIndex(h => /created_time|timestamp|date|time/i.test(h));
    const priorityIdx = rawHeaders.findIndex(h => /^priority$/i.test(h.trim()));

    // Question columns (exclude ad technical metadata, preserve customer questions)
    const questionIndices = rawHeaders.map((h, i) => {
      const trimmed = (h || '').trim();
      if (i === nameIdx || i === phoneIdx || i === emailIdx || i === timeIdx || i === assignedIdx || i === priorityIdx) return -1;
      if (/^(id|_id|is_organic|inbox_url|lead_status|retailer_item_id|page_id|page_name|priority)$/i.test(trimmed)) return -1;
      if (/^(ad|adset|campaign|form)_(id|name)$/i.test(trimmed)) return -1;
      if (/^platform$/i.test(trimmed)) return -1; // Only discard the literal single-word FB "platform" column
      if (/^full_name$|^phone_number$|^email$/i.test(trimmed)) return -1;
      if (/^f:|^c:|^ag:|^as:/i.test(trimmed)) return -1;
      return i;
    }).filter(i => i !== -1);

    const leads = [];
    const seenPhoneKeys = new Set<string>();

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;

      let name = nameIdx !== -1 && row[nameIdx] ? row[nameIdx].trim() : `Lead #${i}`;
      let rawPhone = phoneIdx !== -1 && row[phoneIdx] ? row[phoneIdx].trim() : '';
      let email = emailIdx !== -1 && row[emailIdx] ? row[emailIdx].trim() : '';
      
      let source = '';
      if (formNameIdx !== -1 && row[formNameIdx]?.trim()) {
        source = row[formNameIdx].trim();
      } else if (campaignNameIdx !== -1 && row[campaignNameIdx]?.trim()) {
        source = row[campaignNameIdx].trim();
      } else if (adNameIdx !== -1 && row[adNameIdx]?.trim()) {
        source = row[adNameIdx].trim();
      } else if (sourceIdx !== -1 && row[sourceIdx]?.trim()) {
        source = row[sourceIdx].trim();
      } else {
        source = 'Ecommerce Lead Form';
      }

      let assignedRaw = assignedIdx !== -1 && row[assignedIdx] ? row[assignedIdx].trim() : '';

      // Clean phone number
      let cleanPhone = normalizePhone(rawPhone);
      if (!cleanPhone && row[rawHeaders.length - 1]) {
        cleanPhone = normalizePhone(row[rawHeaders.length - 1]);
      }

      // Check if this row is a Meta Lead Ads testing tool dummy lead
      const isMetaTest = 
        !cleanPhone && (
          /test\s*lead|dummy/i.test(rawPhone) || 
          /test\s*lead|dummy/i.test(name) || 
          /test@meta\.com/i.test(email) ||
          row.some(cell => /<test lead: dummy data/i.test(cell))
        );

      if (isMetaTest) {
        cleanPhone = `+9198765432${String(i).padStart(2, '0')}`;
        if (/test\s*lead|dummy/i.test(name)) {
          name = `Test Client #${i} (Meta Lead)`;
        }
      }

      const phoneKey = getPhoneKey(cleanPhone);
      if (!phoneKey || !isValidRealPhone(cleanPhone)) continue;
      if (seenPhoneKeys.has(phoneKey)) continue;
      seenPhoneKeys.add(phoneKey);

      // Clean name
      if (/test\s*lead|dummy/i.test(name)) {
        name = `Demo Client #${phoneKey.slice(-4)}`;
      } else {
        name = name.replace(/[?_]/g, ' ').replace(/\s+/g, ' ').trim() || `Client ${phoneKey.slice(-4)}`;
      }

      // Parse custom fields
      const customFields: Record<string, string> = {};
      questionIndices.forEach((colIdx) => {
        const rawHeader = rawHeaders[colIdx];
        let val = row[colIdx];
        if (val) {
          if (/<test lead: dummy data for|dummy data|test lead/i.test(val)) {
            if (/seller.*account|flipkart/i.test(rawHeader)) val = '✅ Yes';
            else if (/gst/i.test(rawHeader)) val = '✅ Yes';
            else if (/rajasthan/i.test(rawHeader)) val = '✅ Yes';
            else if (/platform|selling|sell/i.test(rawHeader)) val = 'Flipkart';
            else val = '✅ Yes';
          } else if (/^\s*yes\b/i.test(val)) {
            val = '✅ Yes';
          } else if (/^\s*no\b/i.test(val)) {
            val = '❌ No';
          } else if (/haven.{0,3}t_decided|decided_yet/i.test(val)) {
            val = "Haven't Decided Yet";
          } else if (/^(amazon|flipkart|meesho|myntra|shopify|ajio)$/i.test(val.trim())) {
            val = val.trim().charAt(0).toUpperCase() + val.trim().slice(1).toLowerCase();
          } else {
            val = val.replace(/[?_]/g, ' ').trim();
          }
        }

        const cleanQuestion = rawHeader
          .replace(/_/g, ' ')
          .replace(/\?/g, '')
          .replace(/\b\w/g, c => c.toUpperCase())
          .trim();

        const isExcludedMetadata = 
          /^(ad\s*name|adset\s*name|campaign\s*name|form\s*name|platform|is_organic|retailer.*|inbox_url|lead_status|priority)$/i.test(cleanQuestion.trim()) ||
          /^(id|_id|ad_id|adset_id|campaign_id|form_id)$/i.test(cleanQuestion.trim());

        if (val && !isExcludedMetadata) {
          customFields[cleanQuestion] = val;
        }
      });

      const rawPriority = priorityIdx !== -1 && row[priorityIdx] ? row[priorityIdx].trim().toLowerCase() : '';
      const priority = (['low', 'medium', 'high'].includes(rawPriority) ? rawPriority : undefined);

      leads.push({
        id: `lead_sheet_${phoneKey}`,
        name,
        phone: cleanPhone,
        email: email || undefined,
        source: source || 'flipkart',
        sheetId: spreadsheetId || '1IknloStvr9tK1G3V2X6sPVZNjiSqU7S8h1tKZTGKH8s',
        customFields,
        priority,
        sheetRowId: `row-${i + 1}`,
        assignedToRaw: assignedRaw || undefined,
        createdAt: timeIdx !== -1 && row[timeIdx] ? new Date(row[timeIdx]).toISOString() : new Date().toISOString(),
      });
    }

    return NextResponse.json({
      success: true,
      spreadsheetId,
      headers: rawHeaders,
      leads,
      count: leads.length,
      message: `Fetched ${leads.length} unique leads successfully from Google Sheet.`
    });
  } catch (error: any) {
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to sync Google Sheet'
    }, { status: 500 });
  }
}

