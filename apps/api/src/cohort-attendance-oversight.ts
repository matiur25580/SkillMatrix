export type AttendanceStatus = "attended" | "partial" | "absent" | "excused";
export function summarizeCohortAttendance(input: { enrolled: number; counts: Partial<Record<AttendanceStatus, number>> }) {
 const enrolled=Math.max(0,Math.trunc(input.enrolled));
 const attended=Math.max(0,Math.trunc(input.counts.attended??0));
 const partial=Math.max(0,Math.trunc(input.counts.partial??0));
 const absent=Math.max(0,Math.trunc(input.counts.absent??0));
 const excused=Math.max(0,Math.trunc(input.counts.excused??0));
 const recorded=attended+partial+absent+excused;
 return {
  enrolled,recorded,attended,partial,absent,excused,
  missing:Math.max(0,enrolled-recorded),
  coveragePercent:enrolled===0?null:Math.round(Math.min(recorded,enrolled)/enrolled*100),
  participationPercent:enrolled===0?null:Math.round(Math.min(attended+partial,enrolled)/enrolled*100)
 };
}
