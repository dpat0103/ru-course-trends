import { describe, expect, it } from "vitest";
import { compare, delivery, instructors, shardLetter, summarizeCampus } from "./summarize.mjs";

const room = { campusLocation: "2", buildingCode: "HLL", meetingDay: "M", startTimeMilitary: "1020" };
const online = { campusLocation: "O", campusName: "ONLINE", meetingDay: "T", startTimeMilitary: "1700" };

describe("delivery", () => {
  it("is in person when a meeting has a building", () => {
    expect(delivery({ meetingTimes: [room] })).toBe("inPerson");
  });

  it("is online when every meeting is online", () => {
    expect(delivery({ meetingTimes: [online] })).toBe("online");
    expect(delivery({ meetingTimes: [{ meetingModeCode: "90" }] })).toBe("online");
  });

  it("is hybrid when it mixes both", () => {
    expect(delivery({ meetingTimes: [online, room] })).toBe("hybrid");
  });

  it("treats the Spring 2021 remote note as online even with a campus listed", () => {
    const campusNoRoom = { campusLocation: "1", meetingDay: "M", startTimeMilitary: "0830" };
    expect(delivery({ meetingTimes: [campusNoRoom] })).toBe("noRoom");
    expect(delivery({ meetingTimes: [campusNoRoom], commentsText: "Course section taught by remote instruction" })).toBe("online");
  });

  it("is by arrangement with no meeting time", () => {
    expect(delivery({ meetingTimes: [{ meetingDay: "", startTimeMilitary: "" }] })).toBe("arranged");
    expect(delivery({})).toBe("arranged");
  });
});

describe("helpers", () => {
  it("dedupes and trims instructor names", () => {
    expect(instructors({ instructors: [{ name: " SMITH, J " }, { name: "SMITH, J" }, { name: "" }, { name: "ADAMS, K" }] })).toEqual([
      "ADAMS, K",
      "SMITH, J",
    ]);
  });

  it("shards by first letter", () => {
    expect(shardLetter("SMITH, J")).toBe("S");
    expect(shardLetter("'T HOOFT")).toBe("_");
  });

  it("sorts arrays element by element", () => {
    expect([["b", 1], ["a", 2], ["a", 1]].sort(compare)).toEqual([["a", 1], ["a", 2], ["b", 1]]);
  });
});

describe("summarizeCampus", () => {
  const course = (sections) => ({
    courseString: "01:198:111",
    subject: "198",
    subjectDescription: "Computer Science",
    title: "INTRO COMPUTER SCI",
    level: "U",
    credits: 4,
    coreCodes: [{ coreCode: "QQ" }],
    sections,
  });
  const terms = [
    { year: 2025, term: 9, courses: [course([{ instructors: [{ name: "RUSSO, MARK" }], meetingTimes: [room] }])] },
    {
      year: 2026,
      term: 1,
      courses: [
        course([
          { instructors: [{ name: "RUSSO, MARK" }], meetingTimes: [room, { ...room, meetingDay: "W" }] },
          { instructors: [{ name: "RUSSO, MARK" }], meetingTimes: [online] },
          { instructors: [], meetingTimes: [] },
        ]),
      ],
    },
  ];
  const { files, info } = summarizeCampus("NB", terms);

  it("totals each term", () => {
    const [fall, spring] = files["NB/overview.json"].terms;
    expect(fall).toMatchObject({ key: "2025-9", courses: 1, sections: 1, instructors: 1, unassigned: 0 });
    expect(spring).toMatchObject({ key: "2026-1", sections: 3, unassigned: 1, undergrad: 3 });
    expect(spring.delivery).toEqual({ inPerson: 1, online: 1, hybrid: 0, noRoom: 0, arranged: 1 });
    expect(info.terms).toEqual(["2025-9", "2026-1"]);
  });

  it("counts each meeting day in the time grid", () => {
    const grid = files["NB/overview.json"].heat.grid["2026-1"];
    expect(grid[0][10 - 7]).toBe(1); // Monday 10 AM
    expect(grid[2][10 - 7]).toBe(1); // Wednesday 10 AM
    expect(grid[1][17 - 7]).toBe(1); // Tuesday 5 PM (online, but scheduled)
  });

  it("records sections per instructor for each course term", () => {
    const record = files["NB/subject/198.json"].courses[0];
    expect(record.terms["2026-1"]).toEqual({ s: 3, i: [["RUSSO, MARK", 2]], d: [1, 1, 0, 0, 1] });
    expect(files["NB/instructors/R.json"]["RUSSO, MARK"]).toEqual([
      ["2025-9", "01:198:111", "INTRO COMPUTER SCI", 1],
      ["2026-1", "01:198:111", "INTRO COMPUTER SCI", 2],
    ]);
  });

  it("builds the search index", () => {
    expect(files["NB/search.json"]).toEqual({
      courses: [["01:198:111", "INTRO COMPUTER SCI"]],
      subjects: [["198", "Computer Science"]],
      instructors: ["RUSSO, MARK"],
    });
  });
});
