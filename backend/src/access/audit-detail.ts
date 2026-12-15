import type { Request } from 'express'

/** What a handler adds to its request's audit row. Never search text or names. */
export interface AuditDetail {
  /** directory.person id of the profile shown, for PROFILE_VIEW. */
  subjectPersonId?: number
  /** Rows returned, for SEARCH. */
  resultCount?: number
}

type RequestWithAuditDetail = Request & { auditDetail?: AuditDetail }

/** Call from a handler (with `@Req()`) before returning. */
export function recordAuditDetail(request: Request, detail: AuditDetail): void {
  const target = request as RequestWithAuditDetail
  target.auditDetail = { ...target.auditDetail, ...detail }
}

export const auditDetailOf = (request: Request): AuditDetail =>
  (request as RequestWithAuditDetail).auditDetail ?? {}
