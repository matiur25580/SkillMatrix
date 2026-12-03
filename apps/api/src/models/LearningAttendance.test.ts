import {describe,expect,it} from "vitest";
import {Types} from "mongoose";
import {CohortAttendance,CohortAttendanceEvent} from "./LearningAttendance.js";

describe("cohort attendance schemas",()=>{
 const base=()=>({organizationId:new Types.ObjectId(),cohortId:new Types.ObjectId(),enrollmentId:new Types.ObjectId(),employeeId:new Types.ObjectId(),status:"attended",minutesAttended:45,recordedBy:new Types.ObjectId(),recordedAt:new Date()});
 it("accepts a valid attendance record",()=>expect(new CohortAttendance(base()).validateSync()).toBeUndefined());
 it("rejects unknown attendance states",()=>expect(new CohortAttendance({...base(),status:"passed"}).validateSync()?.errors.status).toBeDefined());
 it("rejects negative attendance minutes",()=>expect(new CohortAttendance({...base(),minutesAttended:-1}).validateSync()?.errors.minutesAttended).toBeDefined());
 it("accepts an actor-attributed attendance event",()=>expect(new CohortAttendanceEvent({organizationId:new Types.ObjectId(),cohortId:new Types.ObjectId(),attendanceId:new Types.ObjectId(),enrollmentId:new Types.ObjectId(),eventType:"attendance_recorded",actorId:new Types.ObjectId(),occurredAt:new Date()}).validateSync()).toBeUndefined());
});
