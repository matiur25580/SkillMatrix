import {describe,expect,it} from "vitest";
import {summarizeCohortAttendance} from "./cohort-attendance-oversight.js";
describe("cohort attendance oversight",()=>{
 it("reports status totals, missing records and bounded coverage",()=>{
  expect(summarizeCohortAttendance({enrolled:10,counts:{attended:5,partial:1,absent:2,excused:1}})).toEqual({enrolled:10,recorded:9,attended:5,partial:1,absent:2,excused:1,missing:1,coveragePercent:90,participationPercent:60});
 });
 it("returns null percentages for cohorts with no active enrollments",()=>{
  expect(summarizeCohortAttendance({enrolled:0,counts:{}})).toEqual({enrolled:0,recorded:0,attended:0,partial:0,absent:0,excused:0,missing:0,coveragePercent:null,participationPercent:null});
 });
 it("never reports coverage or participation above 100 percent",()=>{
  expect(summarizeCohortAttendance({enrolled:2,counts:{attended:3,partial:1}}).coveragePercent).toBe(100);
  expect(summarizeCohortAttendance({enrolled:2,counts:{attended:3,partial:1}}).participationPercent).toBe(100);
 });
});
