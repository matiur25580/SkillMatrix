import {useEffect,useState,type FormEvent} from "react";
type Tab="employees"|"teams"|"job-roles"|"skills";
type RecordItem={_id:string;name?:string;displayName?:string;code?:string;employeeCode?:string;category?:string;workEmail?:string;status?:string;teamId?:{name:string};jobRoleId?:{name:string}};
const API=(import.meta.env.VITE_API_BASE_URL as string|undefined)||"http://localhost:4000";
async function request<T>(path:string,token:string,init:RequestInit={}):Promise<T>{
 const response=await fetch(API+path,{...init,credentials:"include",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token}});
 if(!response.ok){const body=await response.json().catch(()=>null);throw new Error(body?.error?.message||"The request could not be completed");}
 return response.json() as Promise<T>;
}
export default function WorkforceRegistry({token,organizationId}:{token:string;organizationId:string}){
 const [tab,setTab]=useState<Tab>("employees"),[items,setItems]=useState<RecordItem[]>([]),[teams,setTeams]=useState<RecordItem[]>([]),[roles,setRoles]=useState<RecordItem[]>([]);
 const [name,setName]=useState(""),[code,setCode]=useState(""),[category,setCategory]=useState(""),[email,setEmail]=useState(""),[teamId,setTeamId]=useState(""),[jobRoleId,setJobRoleId]=useState(""),[query,setQuery]=useState(""),[page,setPage]=useState(1),[pages,setPages]=useState(1),[refresh,setRefresh]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const base="/api/v1/organizations/"+organizationId+"/workforce";
 useEffect(()=>{
  let active=true;const suffix="?page="+page+"&limit=20"+(query?"&q="+encodeURIComponent(query):"");
  request<{items:RecordItem[];pagination:{pages:number}}>(base+"/"+tab+suffix,token).then(data=>{if(active){setItems(data.items);setPages(data.pagination.pages||1);}}).catch(e=>{if(active)setError(e.message);});
  if(tab==="employees")Promise.all([request<{items:RecordItem[]}>(base+"/teams?page=1&limit=100",token),request<{items:RecordItem[]}>(base+"/job-roles?page=1&limit=100",token)]).then(([a,b])=>{if(active){setTeams(a.items);setRoles(b.items);}}).catch(e=>{if(active)setError(e.message);});
  return()=>{active=false;};
 },[base,token,tab,page,query,refresh]);
 async function create(event:FormEvent){
  event.preventDefault();setBusy(true);setError("");setNotice("");
  const body=tab==="employees"?{employeeCode:code,displayName:name,...(email?{workEmail:email}:{}),...(teamId?{teamId}:{}),...(jobRoleId?{jobRoleId}:{})}:tab==="skills"?{name,code,category}:{name,code};
  try{await request(base+"/"+tab,token,{method:"POST",body:JSON.stringify(body)});setName("");setCode("");setCategory("");setEmail("");setTeamId("");setJobRoleId("");setRefresh(v=>v+1);setNotice("Record created successfully.");}
  catch(e){setError(e instanceof Error?e.message:"Unable to create record");}finally{setBusy(false);}
 }
 async function updateStatus(item:RecordItem,status:string){
  setError("");try{await request(base+"/employees/"+item._id,token,{method:"PATCH",body:JSON.stringify({status})});setRefresh(v=>v+1);setNotice("Employee status updated.");}
  catch(e){setError(e instanceof Error?e.message:"Unable to update employee");}
 }
 return <section className="panel workforce-panel">
  <div className="panel-head"><div><p className="eyebrow">MILESTONE 3 · MASTER DATA</p><h2>Workforce registry</h2></div><span className="role">HR workspace</span></div>
  <div className="registry-tabs">{(["employees","teams","job-roles","skills"] as Tab[]).map(value=><button type="button" key={value} className={tab===value?"active":""} onClick={()=>{setTab(value);setPage(1);setError("");}}>{value.replace("-"," ")}</button>)}</div>
  <div className="registry-toolbar"><input aria-label="Search registry" placeholder="Search name, email or code" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}} /></div>
  <form className="registry-form" onSubmit={create}>
   <label>{tab==="employees"?"Employee name":"Name"}<input required minLength={2} maxLength={100} value={name} onChange={e=>setName(e.target.value)} /></label>
   <label>{tab==="employees"?"Employee code":"Code"}<input required minLength={2} maxLength={tab==="skills"?30:30} value={code} onChange={e=>setCode(e.target.value.toUpperCase())} /></label>
   {tab==="employees"&&<label>Work email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} /></label>}
   {tab==="employees"&&<><label>Team<select value={teamId} onChange={e=>setTeamId(e.target.value)}><option value="">Unassigned</option>{teams.map(t=><option key={t._id} value={t._id}>{t.name}</option>)}</select></label><label>Job role<select value={jobRoleId} onChange={e=>setJobRoleId(e.target.value)}><option value="">Unassigned</option>{roles.map(r=><option key={r._id} value={r._id}>{r.name}</option>)}</select></label></>}
   {tab==="skills"&&<label>Category<input required minLength={2} maxLength={60} value={category} onChange={e=>setCategory(e.target.value)} /></label>}
   <button className="primary" disabled={busy}>{busy?"Saving…":"Add "+(tab==="job-roles"?"job role":tab==="employees"?"employee":tab.slice(0,-1))}</button>
  </form>
  {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="notice" role="status">{notice}</p>}
  <div className="registry-table-wrap"><table className="registry-table"><thead><tr><th>Name</th><th>Code</th><th>Details</th><th>Status</th></tr></thead><tbody>{items.map(item=><tr key={item._id}><td>{item.displayName||item.name}</td><td>{item.employeeCode||item.code}</td><td>{item.category||item.workEmail||item.teamId?.name||item.jobRoleId?.name||"—"}</td><td>{tab==="employees"?<select aria-label={"Status for "+(item.displayName||item.employeeCode)} value={item.status||"active"} onChange={e=>updateStatus(item,e.target.value)}><option value="active">Active</option><option value="on_leave">On leave</option><option value="inactive">Inactive</option></select>:item.status||"active"}</td></tr>)}{items.length===0&&<tr><td colSpan={4} className="empty-cell">No matching records found.</td></tr>}</tbody></table></div>
  <div className="registry-pagination"><button type="button" className="secondary" disabled={page<=1} onClick={()=>setPage(v=>v-1)}>Previous</button><span>Page {page} of {pages}</span><button type="button" className="secondary" disabled={page>=pages} onClick={()=>setPage(v=>v+1)}>Next</button></div>
 </section>;
}
