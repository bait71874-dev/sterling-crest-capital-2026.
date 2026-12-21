export function planOut(row) {
  if (!row) return null;
  let benefits = [];
  try {
    benefits = JSON.parse(row.benefits_json || '[]');
  } catch {
    benefits = [];
  }
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    tier: row.tier,
    minAmountUsdMinor: row.min_amount_usd_minor,
    maxAmountUsdMinor: row.max_amount_usd_minor,
    durationDays: row.duration_days,
    description: row.description,
    benefits,
    riskInfo: row.risk_info,
    status: row.status,
    sortOrder: row.sort_order,
    isDemo: !!row.is_demo,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function txOut(row) {
  return {
    id: row.id,
    reference: row.reference,
    customerId: row.customer_id,
    type: row.type,
    amountUsdMinor: row.amount_usd_minor,
    displayCurrency: row.display_currency,
    displayAmountMinor: row.display_amount_minor,
    status: row.status,
    method: row.method,
    note: row.note,
    isDemo: !!row.is_demo,
    createdAt: row.created_at,
    processedAt: row.processed_at,
    processedBy: row.processed_by,
  };
}

export const transactionOut = txOut;

export function investmentOut(row) {
  return {
    id: row.id,
    reference: row.reference,
    customerId: row.customer_id,
    planId: row.plan_id,
    planName: row.plan_name,
    amountUsdMinor: row.amount_usd_minor,
    displayCurrency: row.display_currency,
    displayAmountMinor: row.display_amount_minor,
    durationDays: row.duration_days,
    status: row.status,
    note: row.note,
    adminNote: row.admin_note,
    isDemo: !!row.is_demo,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
    reviewedBy: row.reviewed_by,
    startAt: row.start_at,
    maturityAt: row.maturity_at,
  };
}

export function depositOut(row) {
  return {
    id: row.id,
    reference: row.reference,
    customerId: row.customer_id,
    amountUsdMinor: row.amount_usd_minor,
    displayCurrency: row.display_currency,
    displayAmountMinor: row.display_amount_minor,
    method: row.method,
    externalReference: row.external_reference,
    note: row.note,
    status: row.status,
    adminNote: row.admin_note,
    isDemo: !!row.is_demo,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
    reviewedBy: row.reviewed_by,
  };
}

export function withdrawalOut(row) {
  return {
    id: row.id,
    reference: row.reference,
    customerId: row.customer_id,
    amountUsdMinor: row.amount_usd_minor,
    displayCurrency: row.display_currency,
    displayAmountMinor: row.display_amount_minor,
    method: row.method,
    destination: row.destination,
    note: row.note,
    status: row.status,
    adminNote: row.admin_note,
    isDemo: !!row.is_demo,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
    reviewedBy: row.reviewed_by,
  };
}

export function notificationOut(row) {
  return {
    id: row.id,
    customerId: row.customer_id,
    title: row.title,
    body: row.body,
    category: row.category,
    isRead: !!row.is_read,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

export function activityOut(row) {
  return {
    id: row.id,
    customerId: row.customer_id,
    actorRole: row.actor_role,
    action: row.action,
    detail: row.detail,
    createdAt: row.created_at,
  };
}

export function customerOut(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    country: row.country,
    status: row.status,
    emailVerified: !!row.email_verified,
    balanceUsdMinor: row.balance_usd_minor,
    displayCurrency: row.display_currency,
    isDemo: !!row.is_demo,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function ticketOut(row) {
  return {
    id: row.id,
    reference: row.reference,
    customerId: row.customer_id,
    name: row.name,
    email: row.email,
    subject: row.subject,
    category: row.category,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function messageOut(row) {
  return {
    id: row.id,
    ticketId: row.ticket_id,
    senderRole: row.sender_role,
    senderName: row.sender_name,
    body: row.body,
    createdAt: row.created_at,
  };
}
