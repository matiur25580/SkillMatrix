import {useEffect,useState,type FormEvent} from "react";
import WorkforceRegistry from "./WorkforceRegistry.js";
import SkillAssessments from "./SkillAssessments.js";
import CredentialIntelligence from "./CredentialIntelligence.js";
import LearningDevelopment from "./LearningDevelopment.js";
import LearningCohorts from "./LearningCohorts.js";
import LearningAttendance from "./LearningAttendance.js";
import CompetencyVerification from "./CompetencyVerification.js";

type User={id:string;email:string;displayName:string};
type Membership={id:string;name:string;slug:string;role:string};
type Member={id:string;user:{id:string;email:string;displayName:string};role:string;status:string};
const API=(import.meta.env.VITE_API_BASE_URL as string|undefined)||"http://localhost:4000";
async function api<T>(path:string,token?:string,init:RequestInit={}):Promise<T>{
 const response=await fetch(API+path,{...init,credentials:"include",headers:{"Content-Type":"application/json",...(token?{Authorization:`Bearer ${token}`}:{}),}});
 if(!response.ok){const body=await response.json().catch(()=>null);throw new Error(body?.error?.message||"The request could not be completed");}
 if(response.status===204)return undefined as T;
 return response.json() as Promise<T>;
}
export default function App(){
 const [user,setUser]=useState<User|null>(null);
 const [token,setToken]=useState<string|null>(null);
 const [memberships,setMemberships]=useState<Membership[]>([]);
 const [activeOrg,setActiveOrg]=useState("");
 const [members,setMembers]=useState<Member[]>([]);
 const [mode,setMode]=useState<"login"|"register">("login");
 const [displayName,setDisplayName]=useState("");
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [organizationName,setOrganizationName]=useState("");
 const [inviteEmail,setInviteEmail]=useState("");
 const [inviteRole,setInviteRole]=useState("employee");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 async function loadProfile(accessToken:string){
  const data=await api<{user:User;memberships:Membership[]}>("/api/v1/auth/me",accessToken);
  setUser(data.user);setMemberships(data.memberships);
  setActiveOrg(current=>current||data.memberships[0]?.id||"");
 }
 useEffect(()=>{
  let mounted=true;
  api<{accessToken:string}>("/api/v1/auth/refresh",undefined,{method:"POST"})
   .then(async data=>{if(!mounted)return;setToken(data.accessToken);await loadProfile(data.accessToken);})
   .catch(()=>{});
  return()=>{mounted=false;};
 },[]);
 useEffect(()=>{
  const selected=memberships.find(m=>m.id===activeOrg);
  if(!token||!activeOrg||!selected||!["owner","hr_admin"].includes(selected.role)){setMembers([]);return;}
  api<{items:Member[]}>(`/api/v1/organizations/${activeOrg}/members`,token)
   .then(data=>setMembers(data.items)).catch(e=>setError(e.message));
 },[token,activeOrg,memberships]);
 async function submit(event:FormEvent){
  event.preventDefault();setBusy(true);setError("");setNotice("");
  try{
   const path=mode==="login"?"/api/v1/auth/login":"/api/v1/auth/register";
   const body=mode==="login"?{email,password}:{displayName,email,password,organizationName};
   const data=await api<{accessToken:string;user:User;memberships?:Membership[];organization?:{id:string;name:string;slug:string;role:string}}>(path,undefined,{method:"POST",body:JSON.stringify(body)});
   setToken(data.accessToken);setUser(data.user);
   if(data.memberships)setMemberships(data.memberships);
   if(data.organization){setMemberships([{id:data.organization.id,name:data.organization.name,slug:data.organization.slug,role:data.organization.role}]);setActiveOrg(data.organization.id);}
   await loadProfile(data.accessToken);setPassword("");
  }catch(e){setError(e instanceof Error?e.message:"Unable to sign in");}
  finally{setBusy(false);}
 }
 async function logout(){
  if(!token)return;setBusy(true);
  try{await api<void>("/api/v1/auth/logout-all",token,{method:"POST"});}
  catch(e){setError(e instanceof Error?e.message:"Unable to sign out");}
  setToken(null);setUser(null);setMemberships([]);setMembers([]);setActiveOrg("");setBusy(false);
 }
 async function invite(event:FormEvent){
  event.preventDefault();if(!token||!activeOrg)return;setBusy(true);setError("");setNotice("");
  try{
   await api(`/api/v1/organizations/${activeOrg}/members`,token,{method:"POST",body:JSON.stringify({email:inviteEmail,role:inviteRole})});
   const data=await api<{items:Member[]}>(`/api/v1/organizations/${activeOrg}/members`,token);
   setMembers(data.items);setInviteEmail("");setNotice("Member added successfully.");
  }catch(e){setError(e instanceof Error?e.message:"Unable to add member");}
  finally{setBusy(false);}
 }
 return <main className="shell">
  <nav><span className="mark">S</span><strong>SkillMatrix</strong><span className="nav-note">WORKFORCE INTELLIGENCE</span></nav>
  {!user?<section className="auth-layout">
   <div className="hero"><p className="eyebrow">PEOPLE · CAPABILITY · GROWTH</p><h1>Build a clearer view of <em>workforce capability.</em></h1><p className="intro">Secure organization workspaces for transparent skills intelligence and accountable human decisions.</p></div>
   <form className="auth-card" onSubmit={submit}>
    <div className="switch"><button type="button" className={mode==="login"?"selected":""} onClick={()=>setMode("login")}>Sign in</button><button type="button" className={mode==="register"?"selected":""} onClick={()=>setMode("register")}>Create workspace</button></div>
    <h2>{mode==="login"?"Welcome back":"Create your account"}</h2>
    {mode==="register"&&<label>Full name<input required minLength={2} maxLength={100} value={displayName} onChange={e=>setDisplayName(e.target.value)} /></label>}
    <label>Work email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} /></label>
    <label>Password<input required type="password" minLength={mode==="register"?12:1} value={password} onChange={e=>setPassword(e.target.value)} /></label>
    {mode==="register"&&<label>Organization name<input required minLength={2} maxLength={120} value={organizationName} onChange={e=>setOrganizationName(e.target.value)} /></label>}
    {error&&<p className="error" role="alert">{error}</p>}
    <button className="primary" disabled={busy}>{busy?"Please wait…":mode==="login"?"Sign in securely":"Create workspace"}</button>
    <p className="fine-print">Refresh credentials are held in a secure HttpOnly cookie. Access tokens remain in memory only.</p>
   </form>
  </section>:<section className="workspace">
   <div className="workspace-head"><div><p className="eyebrow">SECURE WORKSPACE</p><h1>Good to see you, <em>{user.displayName.split(" ")[0]}.</em></h1><p className="intro">{user.email}</p></div><button className="secondary" onClick={logout} disabled={busy}>Sign out</button></div>
   <div className="workspace-grid">
    <section className="panel"><div className="panel-head"><div><p className="eyebrow">ORGANIZATION</p><h2>Your workspaces</h2></div></div>
     {memberships.length? <select value={activeOrg} onChange={e=>setActiveOrg(e.target.value)}>{memberships.map(m=><option key={m.id} value={m.id}>{m.name} · {m.role.replace("_"," ")}</option>)}</select>:<p>No active organization memberships found.</p>}
     {memberships.find(m=>m.id===activeOrg)&&<p className="muted">Workspace slug: {memberships.find(m=>m.id===activeOrg)?.slug}</p>}
    </section>
    <section className="panel"><p className="eyebrow">MEMBERSHIP DIRECTORY</p><h2>People in this workspace</h2>
     {members.length?<ul className="member-list">{members.map(m=><li key={m.id}><span><strong>{m.user.displayName}</strong><small>{m.user.email}</small></span><span className="role">{m.role.replace("_"," ")}</span></li>)}</ul>:<p className="muted">No member records to display, or your role does not include directory access.</p>}
     {memberships.find(m=>m.id===activeOrg&&["owner","hr_admin"].includes(m.role))&&<form className="invite-form" onSubmit={invite}><h3>Add an existing user</h3><label>Email<input type="email" required value={inviteEmail} onChange={e=>setInviteEmail(e.target.value)} /></label><label>Role<select value={inviteRole} onChange={e=>setInviteRole(e.target.value)}><option value="employee">Employee</option><option value="assessor">Assessor</option><option value="department_manager">Department manager</option><option value="auditor">Auditor</option><option value="hr_admin">HR administrator</option></select></label><button className="primary" disabled={busy}>Add member</button></form>}
    </section>
   </div>
   {memberships.find(m=>m.id===activeOrg&&["owner","hr_admin"].includes(m.role))&&token&&activeOrg&&<><WorkforceRegistry token={token} organizationId={activeOrg}/><SkillAssessments token={token} organizationId={activeOrg}/><CredentialIntelligence token={token} organizationId={activeOrg}/><LearningDevelopment token={token} organizationId={activeOrg}/><LearningCohorts token={token} organizationId={activeOrg}/><LearningAttendance token={token} organizationId={activeOrg}/></>}
   {memberships.find(m=>m.id===activeOrg&&["owner","hr_admin","assessor"].includes(m.role))&&token&&activeOrg&&<CompetencyVerification token={token} organizationId={activeOrg} userId={user.id} canManage={["owner","hr_admin"].includes(memberships.find(m=>m.id===activeOrg)?.role||"")}/>}
   {error&&<p className="error" role="alert">{error}</p>}{notice&&<p className="notice" role="status">{notice}</p>}
  </section>}
  <footer>SkillMatrix <span>Transparent insights. Human decisions.</span></footer>
 </main>;
}
