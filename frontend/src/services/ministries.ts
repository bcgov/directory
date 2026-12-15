import {
  ministryListSchema,
  ministryPageSchema,
  type MinistryList,
  type MinistryPage,
} from '@directory/shared'
import { apiGet } from './apiFetch'

// Both serve everyone (ADR 0022), like search: the stored token goes along if there is one, and
// no renewal starts.
export function listMinistries(): Promise<MinistryList> {
  return apiGet('/v1/ministries', ministryListSchema, { renew: false })
}

export function getMinistry(publicId: string): Promise<MinistryPage> {
  return apiGet(`/v1/ministries/${publicId}`, ministryPageSchema, { renew: false })
}
