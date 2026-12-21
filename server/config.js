/**
 * Service configuration for Sterling Crest Capital.
 *
 * Real-money investment and settlement services are only enabled when the
 * operator explicitly confirms that the required regulatory authorisation,
 * payment integrations and operational safeguards are in place. Until then the
 * platform records client instructions in the ledger and clearly states that
 * settlement is not active.
 */

export const REAL_MONEY_AUTHORIZED = process.env.REAL_MONEY_AUTHORIZED === 'true';

export const EMAIL_DELIVERY_CONNECTED = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);

/**
 * Without a connected mail service the verification / reset link is returned
 * in the API response so the account flow still completes.
 */
export const EMAIL_LINKS_IN_RESPONSE = !EMAIL_DELIVERY_CONNECTED;

export function serviceStatus() {
  return {
    realMoneyAuthorized: REAL_MONEY_AUTHORIZED,
    settlementEnabled: REAL_MONEY_AUTHORIZED,
    emailDeliveryConnected: EMAIL_DELIVERY_CONNECTED,
    verificationLinksInResponse: EMAIL_LINKS_IN_RESPONSE,
    notice: REAL_MONEY_AUTHORIZED
      ? 'Client instructions are recorded in the ledger and settlement services are active.'
      : 'Client instructions are recorded in the ledger. Real-money settlement is disabled until regulatory authorisation and verified payment integrations are confirmed.',
  };
}
