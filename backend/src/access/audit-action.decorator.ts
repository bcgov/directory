import { SetMetadata } from '@nestjs/common'

/** Codes in directory.audit_action (V1.4.0). Add a code with a migration first. */
export type AuditActionCode =
  'API_REQUEST' | 'ME' | 'SEARCH' | 'PROFILE_VIEW' | 'MINISTRY_LIST' | 'MINISTRY_VIEW'

export const AUDIT_ACTION = 'access:audit-action'

/**
 * Names what a signed-in request does, for its audit row. Whether the action
 * counts toward the lookup limits comes from the audit_action table, not code.
 * Guarded routes without it are audited as API_REQUEST.
 */
export const AuditAction = (code: AuditActionCode) => SetMetadata(AUDIT_ACTION, code)
