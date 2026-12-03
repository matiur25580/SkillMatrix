import {useEffect,useState,type FormEvent} from "react";
type Cohort={_id:string;code:string;title:string;status:string;startsAt:string;endsAt:string};
type Enrollment={_id:string;status:string;employeeId:{employeeCode:string;displayName:string}};
type Attendance={_id:string;status:string;minutesAttended:number;note?:string;employeeId?:{employeeCode:string;displayName:string};recordedAt:string};
type Oversight={asOf:string;cohort:{code:string;title:string;status:string};metrics:{enrolled:number;recorded:number;attended:number;partial:number;absent:number;excused:number;missing:number;coveragePercent:number|null;participationPercent:number|null}};
const API=(import.meta.env.VITE_API_BASE_URL as string|undefined)||"http://localhost:4000";
async function request<T>(path:string,token:string,init:RequestInit={}):Promise<T>{
 const response=await fetch(API+path,{...init,headers:{"Content-Type":"application/json",Authorization:"Bearer "+token,...init.headers}});
 const body=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(body?.error?.message||"Request failed");
 return body as T;
}
export default function LearningAttendance({token,organizationId}:{token:string;organizationId:string}){
 const base="/api/v1/organizations/"+organizationId+"/workforce";
 const [cohorts,setCohorts]=useState<Cohort[]>([]),[selected,setSelected]=useState("");
 const [enrollments,setEnrollments]=useState<Enrollment[]>([]),[attendance,setAttendance]=useState<Attendance[]>([]),[oversight,setOversight]=useState<Oversight|null>(null);
 const [enrollmentId,setEnrollmentId]=useState(""),[status,setStatus]=useState<"attended"|"partial"|"absent"|"excused">("attended");
 const [minutes,setMinutes]=useState(""),[note,setNote]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 async function load(){
  if(!selected)return;
  const [e,a,o]=await Promise.all([
   request<{items:Enrollment[]}>(base+"/learning-cohorts/"+selected+"/enrollments?limit=100",token),
   request<{items:Attendance[]}>(base+"/learning-cohorts/"+selected+"/attendance?limit=100",token),
   request<{oversight:Oversight}>(base+"/learning-cohorts/"+selected+"/attendance/oversight",token)
  ]);
  setEnrollments(e.items.filter(item=>item.status==="enrolled"));setAttendance(a.items);setOversight(o.oversight);
 }
 useEffect(()=>{let live=true;request<{items:Cohort[]}>(base+"/learning-cohorts?limit=100",token).then(r=>{if(!live)return;setCohorts(r.items);setSelected(current=>current||r.items[0]?._id||"");}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[base,token]);
 useEffect(()=>{let live=true;if(selected)Promise.all([
  request<{items:Enrollment[]}>(base+"/learning-cohorts/"+selected+"/enrollments?limit=100",token),
  request<{items:Attendance[]}>(base+"/learning-cohorts/"+selected+"/attendance?limit=100",token),
  request<{oversight:Oversight}>(base+"/learning-cohorts/"+selected+"/attendance/oversight",token)
 ]).then(([e,a,o])=>{if(live){setEnrollments(e.items.filter(x=>x.status==="enrolled"));setAttendance(a.items);setOversight(o.oversight);}}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[base,token,selected]);
 async function submit(event:FormEvent){
  event.preventDefault();if(!selected||!enrollmentId)return;
  setBusy(true);setError("");setNotice("");
  try{await request(base+"/learning-cohorts/"+selected+"/attendance",token,{method:"POST",body:JSON.stringify({enrollmentId,status,minutesAttended:Number(minutes),note:note.trim()||undefined})});setEnrollmentId("");setMinutes("");setNote("");await load();setNotice("Attendance evidence recorded.");}
  catch(e){setError(e instanceof Error?e.message:"Unable to record attendance");}finally{setBusy(false);}
 }
 return <section className="panel">
  <p className="eyebrow">MILESTONE 12 · ATTENDANCE OVERSIGHT</p><h2>Cohort attendance</h2>
  <p className="muted">Record operator-entered attendance for active enrollments and monitor evidence coverage. Percentages describe recorded attendance states only; they are not proficiency, completion or credential decisions.</p>
  {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="notice" role="status">{notice}</p>}
  {oversight&&<div className="metrics" aria-live="polite">
   <article><small>ACTIVE ENROLLMENTS</small><strong>{oversight.metrics.enrolled}</strong><span>{oversight.cohort.code} · {oversight.cohort.status}</span></article>
   <article><small>RECORD COVERAGE</small><strong>{oversight.metrics.coveragePercent===null?"—":oversight.metrics.coveragePercent+"%"}</strong><span>{oversight.metrics.recorded} of {oversight.metrics.enrolled} records</span></article>
   <article><small>ATTENDED / PARTIAL</small><strong>{oversight.metrics.participationPercent===null?"—":oversight.metrics.participationPercent+"%"}</strong><span>{oversight.metrics.attended} attended · {oversight.metrics.partial} partial</span></article>
   <article><small>NO RECORD YET</small><strong>{oversight.metrics.missing}</strong><span>{oversight.metrics.absent} absent · {oversight.metrics.excused} excused</span></article>
  </div>}
  <label>Learning cohort<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select cohort</option>{cohorts.map(c=><option key={c._id} value={c._id}>{c.code} · {c.title} ({c.status})</option>)}</select></label>
  {selected&&<form className="invite-form" onSubmit={submit}>
   <label>Active enrollment<select required value={enrollmentId} onChange={e=>setEnrollmentId(e.target.value)}><option value="">Select employee</option>{enrollments.map(e=><option key={e._id} value={e._id}>{e.employeeId?.displayName||"Employee"} · {e.employeeId?.employeeCode||"—"}</option>)}</select></label>
   <label>Attendance status<select value={status} onChange={e=>{setStatus(e.target.value as typeof status);if(e.target.value==="absent")setMinutes("0");}}><option value="attended">Attended</option><option value="partial">Partial</option><option value="absent">Absent</option><option value="excused">Excused</option></select></label>
   <label>Minutes attended<input type="number" min="0" max="100000" required value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>
   <label>Operator note (optional)<textarea maxLength={1000} value={note} onChange={e=>setNote(e.target.value)} /></label>
   <button className="primary" disabled={busy||!enrollmentId}>{busy?"Saving…":"Record attendance"}</button>
  </form>}
  <h3>Recorded attendance</h3>
  {attendance.length===0?<p className="muted">No attendance records for this cohort.</p>:<ul className="member-list">{attendance.map(item=><li key={item._id}><span><strong>{item.employeeId?.displayName||"Employee"} · {item.status}</strong><small>{item.minutesAttended} minutes · {new Date(item.recordedAt).toLocaleString()}</small></span></li>)}</ul>}
 </section>;
}
