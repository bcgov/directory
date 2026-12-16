import { mailLines } from './OfficeDetails'

const address = {
  address1: 'PO Box 1',
  address2: null,
  city: 'Victoria',
  province: 'BC',
  postalCode: 'V8W 0A1',
}

describe('mailLines', () => {
  it('gives the address, then city, province and postal code on one line', () => {
    expect(mailLines(address)).toEqual(['PO Box 1', 'Victoria, BC V8W 0A1'])
  })

  it('puts a second address line between them', () => {
    expect(mailLines({ ...address, address2: 'Suite 2' })).toEqual([
      'PO Box 1',
      'Suite 2',
      'Victoria, BC V8W 0A1',
    ])
  })

  it.each([
    [{ province: null }, 'Victoria V8W 0A1'],
    [{ city: null }, 'BC V8W 0A1'],
    [{ postalCode: null }, 'Victoria, BC'],
    [{ city: null, province: null }, 'V8W 0A1'],
    [{ city: 'Victoria', province: null, postalCode: null }, 'Victoria'],
  ])('with %o the last line is %s, with no stray punctuation', (missing, line) => {
    expect(mailLines({ ...address, ...missing }).at(-1)).toBe(line)
  })

  it('leaves out the last line when there is no place at all', () => {
    expect(mailLines({ ...address, city: null, province: null, postalCode: null })).toEqual([
      'PO Box 1',
    ])
  })
})
