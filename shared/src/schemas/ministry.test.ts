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
  it("accepts a page and strips unknown keys", () => {
    expect(
      ministryPageSchema.parse({ publicId, name: "Forests", group, id: 3 }),
    ).toEqual({
      publicId,
      name: "Forests",
      group,
    });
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
