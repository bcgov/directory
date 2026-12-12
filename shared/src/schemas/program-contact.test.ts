import { programContactSchema } from './program-contact.js'

const program = {
  publicId: '3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f',
  name: 'Wellness crisis line',
  description: 'Support for mental health crises.',
  organizationName: 'Ministry of Wellness and Recreation',
  urgent: true,
  available24h: false,
  contactMethods: [{ label: 'Phone', value: '1-800-000-0000' }],
}

describe('programContactSchema', () => {
  it('accepts a program with no contact methods and no organization', () => {
    expect(
      programContactSchema.parse({ ...program, organizationName: null, contactMethods: [] }),
    ).toMatchObject({ organizationName: null, contactMethods: [] })
  })

  it('strips fields it does not declare', () => {
    expect(programContactSchema.parse({ ...program, id: 7 })).not.toHaveProperty('id')
  })

  it('requires a UUID public id', () => {
    expect(programContactSchema.safeParse({ ...program, publicId: '7' }).success).toBe(false)
  })
})
