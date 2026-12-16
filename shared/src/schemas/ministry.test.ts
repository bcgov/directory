import {
  ministryListSchema,
  ministryPageSchema,
  ministryParamsSchema,
  ministrySummarySchema,
} from "./ministry.js";

const publicId = "9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21";
const group = { key: "ministry" as const, name: "Ministries" };

describe("ministrySummarySchema", () => {
  it("defaults the leader and deputy to null", () => {
    expect(ministrySummarySchema.parse({ publicId, name: "Forests" })).toEqual({
      publicId,
      name: "Forests",
      leader: null,
      deputy: null,
    });
  });

  it("accepts a premier or minister leader and a deputy, acting or not", () => {
    const summary = {
      publicId,
      name: "Forests",
      leader: { role: "premier", name: "Pat Example", acting: true },
      deputy: { name: "Sam Sample", acting: false },
    };
    expect(ministrySummarySchema.parse(summary)).toEqual(summary);
  });

  it("rejects a leader role it does not know", () => {
    const leader = {
      role: "deputy_minister",
      name: "Pat Example",
      acting: false,
    };
    expect(
      ministrySummarySchema.safeParse({ publicId, name: "Forests", leader })
        .success,
    ).toBe(false);
  });

  it("strips a person id and any other unknown key", () => {
    const parsed = ministrySummarySchema.parse({
      publicId,
      name: "Forests",
      id: 7,
      leader: {
        role: "minister",
        name: "Pat Example",
        acting: false,
        personPublicId: publicId,
      },
    });
    expect(parsed).toEqual({
      publicId,
      name: "Forests",
      leader: { role: "minister", name: "Pat Example", acting: false },
      deputy: null,
    });
  });
});

describe("ministryListSchema", () => {
  it("accepts groups of ministries, and no groups", () => {
    const list = {
      groups: [
        {
          group,
          ministries: [
            ministrySummarySchema.parse({ publicId, name: "Forests" }),
          ],
        },
      ],
    };
    expect(ministryListSchema.parse(list)).toEqual(list);
    expect(ministryListSchema.parse({ groups: [] })).toEqual({ groups: [] });
  });

  it("rejects a group key it does not know", () => {
    const bad = {
      groups: [{ group: { key: "M", name: "Ministry" }, ministries: [] }],
    };
    expect(ministryListSchema.safeParse(bad).success).toBe(false);
  });
});

describe("ministryPageSchema", () => {
  const contact = {
    mail: {
      address1: "1 ZZ Test Street",
      address2: null,
      city: "Victoria",
      province: "BC",
      postalCode: "V8W 0A1",
    },
    contactMethods: [{ label: "Phone", value: "250-555-0110" }],
  };
  const page = {
    publicId,
    name: "Forests",
    group,
    positions: [
      {
        role: "minister" as const,
        title: "Minister of Forests",
        holder: { name: "Pat Example", acting: false },
        office: contact,
      },
      {
        role: "deputy-minister" as const,
        title: "Deputy Minister",
        holder: { name: "Sam Sample", acting: true },
        office: null,
      },
    ],
    generalEnquiries: contact,
    mediaEnquiries: null,
    programs: [
      {
        publicId,
        name: "Report a wildfire",
        urgent: true,
        available24h: true,
        description: "Report a wildfire.",
        contactMethods: [{ label: "Phone", value: "1-800-555-0100" }],
      },
    ],
  };

  it("accepts a full page", () => {
    expect(ministryPageSchema.parse(page)).toEqual(page);
  });

  it("accepts a page with nothing to show", () => {
    const empty = {
      ...page,
      positions: [],
      generalEnquiries: null,
      programs: [],
    };
    expect(ministryPageSchema.parse(empty)).toEqual(empty);
  });

  it.each(["positions", "generalEnquiries", "mediaEnquiries", "programs"])(
    "rejects a page without %s, so an older backend never reads as a ministry with nothing",
    (key) => {
      const { [key as keyof typeof page]: _omitted, ...without } = page;
      expect(ministryPageSchema.safeParse(without).success).toBe(false);
    },
  );

  it("rejects a role it does not know, and a position without a holder", () => {
    const [position] = page.positions;
    expect(
      ministryPageSchema.safeParse({
        ...page,
        positions: [{ ...position, role: "minister_of_state" }],
      }).success,
    ).toBe(false);
    expect(
      ministryPageSchema.safeParse({
        ...page,
        positions: [{ ...position, holder: null }],
      }).success,
    ).toBe(false);
  });

  it("strips ids, dates and a second holder from every level", () => {
    const [position] = page.positions;
    const parsed = ministryPageSchema.parse({
      ...page,
      id: 3,
      positions: [
        {
          ...position,
          id: 4,
          positionTypeCode: "minister",
          holders: [{ name: "Lee Other", acting: false }],
          holder: { ...position!.holder, personPublicId: publicId },
          office: { ...contact, id: 5, endDate: "2099-01-01" },
        },
      ],
      programs: [{ ...page.programs[0], id: 6, organizationName: "Forests" }],
    });
    expect(parsed.positions[0]).toEqual({ ...position, office: contact });
    expect(parsed.programs[0]).toEqual(page.programs[0]);
    expect(Object.keys(parsed).sort()).toEqual(Object.keys(page).sort());
  });
});

describe("ministryParamsSchema", () => {
  it("accepts a UUID and rejects anything else", () => {
    expect(ministryParamsSchema.safeParse({ publicId }).success).toBe(true);
    expect(ministryParamsSchema.safeParse({ publicId: "12" }).success).toBe(
      false,
    );
    expect(
      ministryParamsSchema.safeParse({ publicId: "not-a-uuid" }).success,
    ).toBe(false);
  });
});
