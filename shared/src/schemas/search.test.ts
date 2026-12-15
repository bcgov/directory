import { ApiContractError, parseWithSchema } from "../parse.js";
import {
  SEARCH_MAX_PAGE,
  SEARCH_MAX_QUERY_LENGTH,
  SEARCH_PAGE_SIZE,
  searchQuerySchema,
  searchResultSchema,
  searchResultsSchema,
  searchResultTypeSchema,
} from "./search.js";

const program = {
  type: "program" as const,
  publicId: "3f2b8c1e-6a4d-4c1a-9d0e-5b7a1c2d3e4f",
  name: "Wellness crisis line",
  description: "Support for mental health crises.",
  organizationName: "Ministry of Wellness and Recreation",
  urgent: true,
  available24h: false,
  contactMethods: [{ label: "Phone", value: "1-800-000-0000" }],
};

const ministry = {
  type: "ministry" as const,
  publicId: "9a1d4e60-2b7c-4f35-8c1e-0d6b3a5f7e21",
  name: "Ministry of Wellness and Recreation",
  leader: {
    role: "minister" as const,
    name: "Yarrow Imaginary",
    acting: false,
  },
  deputy: { name: "Tatum Sample", acting: true },
};

describe("searchQuerySchema", () => {
  it("defaults to an empty query on page 1 and searches every type", () => {
    expect(searchQuerySchema.parse({})).toEqual({ q: "", page: 1 });
  });

  it("trims q and coerces page from a string", () => {
    expect(searchQuerySchema.parse({ q: "  fire ", page: "2" })).toEqual({
      q: "fire",
      page: 2,
    });
  });

  it.each(["program", "ministry"] as const)("keeps the %s type", (type) => {
    expect(searchQuerySchema.parse({ type })).toEqual({ q: "", type, page: 1 });
  });

  it("accepts the longest query and the last page", () => {
    const q = "a".repeat(SEARCH_MAX_QUERY_LENGTH);
    expect(
      searchQuerySchema.parse({ q, page: String(SEARCH_MAX_PAGE) }),
    ).toEqual({
      q,
      page: SEARCH_MAX_PAGE,
    });
  });

  it.each([
    ["a query over the limit", { q: "a".repeat(SEARCH_MAX_QUERY_LENGTH + 1) }],
    ["page 0", { page: "0" }],
    ["a negative page", { page: "-1" }],
    ["a fractional page", { page: "1.5" }],
    ["a non-numeric page", { page: "abc" }],
    ["a page past the limit", { page: String(SEARCH_MAX_PAGE + 1) }],
    ["an unknown type", { type: "person" }],
    ["an empty type", { type: "" }],
    ["a repeated type", { type: ["program", "program"] }],
  ])("rejects %s", (_name, input) => {
    expect(searchQuerySchema.safeParse(input).success).toBe(false);
  });

  it("rejects a NUL character in q with a fixed message", () => {
    const result = searchQuerySchema.safeParse({ q: "zzcanaryzz\u0000x" });
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).not.toContain("zzcanaryzz");
  });

  it("does not echo a rejected type in the issue message", () => {
    const result = searchQuerySchema.safeParse({ type: "zzcanaryzz" });
    expect(JSON.stringify(result.error?.issues)).not.toContain("zzcanaryzz");
  });
});

describe("searchResultSchema", () => {
  it("has a member for every result type", () => {
    for (const type of searchResultTypeSchema.options) {
      expect(
        searchResultSchema.options.map((member) => member.shape.type.value),
      ).toContain(type);
    }
  });

  it("rejects an item with no type", () => {
    const { type: _type, ...untyped } = program;
    expect(searchResultSchema.safeParse(untyped).success).toBe(false);
  });

  it("rejects an item with an unknown type", () => {
    expect(
      searchResultSchema.safeParse({ ...program, type: "person" }).success,
    ).toBe(false);
  });

  it("strips fields it does not declare", () => {
    expect(searchResultSchema.parse({ ...program, id: 7 })).not.toHaveProperty(
      "id",
    );
  });

  it("accepts a ministry and strips fields it does not declare", () => {
    expect(
      searchResultSchema.parse({ ...ministry, id: 7, organizationCode: "AF" }),
    ).toEqual(ministry);
  });

  it("keeps a leader and a deputy by name only, and strips a person id", () => {
    const parsed = searchResultSchema.parse({
      ...ministry,
      leader: { ...ministry.leader, publicId: ministry.publicId, id: 3 },
      deputy: { ...ministry.deputy, publicId: ministry.publicId },
    });
    expect(parsed).toEqual(ministry);
    expect(Object.keys(parsed as object).sort()).toEqual([
      "deputy",
      "leader",
      "name",
      "publicId",
      "type",
    ]);
  });

  it.each(["premier", "minister"] as const)("accepts the %s role", (role) => {
    expect(
      searchResultSchema.safeParse({
        ...ministry,
        leader: { ...ministry.leader, role },
      }).success,
    ).toBe(true);
  });

  it("rejects an unknown leader role", () => {
    const leader = { ...ministry.leader, role: "deputy_minister" };
    expect(searchResultSchema.safeParse({ ...ministry, leader }).success).toBe(
      false,
    );
  });

  it("accepts a ministry with no leader or deputy", () => {
    const vacant = { ...ministry, leader: null, deputy: null };
    expect(searchResultSchema.parse(vacant)).toEqual(vacant);
  });

  it("reads a ministry from a backend that predates the leader and deputy as null", () => {
    const { leader: _leader, deputy: _deputy, ...previous } = ministry;
    expect(searchResultSchema.parse(previous)).toEqual({
      ...previous,
      leader: null,
      deputy: null,
    });
  });

  it("rejects a leader with no name", () => {
    const { name: _name, ...nameless } = ministry.leader;
    expect(
      searchResultSchema.safeParse({ ...ministry, leader: nameless }).success,
    ).toBe(false);
  });

  it("rejects a ministry whose publicId is not a UUID", () => {
    expect(
      searchResultSchema.safeParse({ ...ministry, publicId: "7" }).success,
    ).toBe(false);
  });

  it("rejects a ministry with no name", () => {
    const { name: _name, ...nameless } = ministry;
    expect(searchResultSchema.safeParse(nameless).success).toBe(false);
  });
});

describe("searchResultsSchema", () => {
  const page = (count: number) => ({
    items: Array.from({ length: count }, () => program),
    page: 1,
    pageSize: SEARCH_PAGE_SIZE,
    total: count,
  });

  it("accepts a full page", () => {
    expect(
      searchResultsSchema.parse(page(SEARCH_PAGE_SIZE)).items,
    ).toHaveLength(SEARCH_PAGE_SIZE);
  });

  it("accepts a page of both result types", () => {
    const mixed = {
      items: [ministry, program],
      page: 1,
      pageSize: SEARCH_PAGE_SIZE,
      total: 2,
    };
    expect(
      searchResultsSchema.parse(mixed).items.map((item) => item.type),
    ).toEqual(["ministry", "program"]);
  });

  it("rejects more items than a page holds", () => {
    expect(() =>
      parseWithSchema(searchResultsSchema, page(SEARCH_PAGE_SIZE + 1)),
    ).toThrow(ApiContractError);
  });
});
