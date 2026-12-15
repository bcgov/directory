import { toCardLeadership } from './leadership.mapper'

const pat = { givenName: 'Pat', surname: 'Example', isActing: true }
const sam = { givenName: 'Sam', surname: 'Sample', isActing: false }

describe('toCardLeadership', () => {
  it('names the first holder of the leader and the deputy, with the acting flag', () => {
    expect(
      toCardLeadership({ leader: { role: 'premier', holders: [pat, sam] }, deputy: [sam, pat] }),
    ).toEqual({
      leader: { role: 'premier', name: 'Pat Example', acting: true },
      deputy: { name: 'Sam Sample', acting: false },
    })
  })

  it('is null for a missing or vacant leader and for a vacant deputy', () => {
    const empty = { leader: null, deputy: [] }
    expect(toCardLeadership(empty)).toEqual({ leader: null, deputy: null })
    expect(toCardLeadership({ ...empty, leader: { role: 'minister', holders: [] } })).toEqual({
      leader: null,
      deputy: null,
    })
  })
})
