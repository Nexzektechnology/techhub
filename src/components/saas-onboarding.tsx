'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {Building2,Check,ArrowRight} from 'lucide-react';
import {money,cycleName,onboardInput,type SaasPlan,type SaasPrice} from '@/lib/saas-contract';
import {workspaceAddress,storageSize} from '@/lib/form-guidance';
import {reservedSubdomains} from '@/lib/saas-domain-routing';
import {PasswordInput} from './password-input';
const suggest=(name:string)=>{const value=workspaceAddress(name);return reservedSubdomains.has(value)?`${value}-business`:value;};
export function SaasOnboarding({plans,prices,email}:{plans:SaasPlan[];prices:SaasPrice[];email:string}){
 const [selected,setSelected]=useState(plans[0]?.id||''),[name,setName]=useState(''),[slug,setSlug]=useState(''),[custom,setCustom]=useState(false),[primary,setPrimary]=useState('#2457C5');
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[errors,setErrors]=useState<Record<string,string>>({}),[alternative,setAlternative]=useState('');const router=useRouter(),formRef=useRef<HTMLFormElement>(null),inflight=useRef(false),registrationKey=useRef<string|null>(null);
 const current=plans.find(p=>p.id===selected),example=suggest(name)||'nexzek-technologies';
 function clear(field:string){setErrors(old=>Object.fromEntries(Object.entries(old).filter(([key])=>key!==field)));setMessage('');if(field==='slug')setAlternative('');}
 function showErrors(fields:Record<string,string>){setErrors(fields);setMessage('A few details need your attention. Follow the instructions below each field.');requestAnimationFrame(()=>{const input=formRef.current?.elements.namedItem(Object.keys(fields)[0]);if(input instanceof HTMLElement)input.focus();});}
 const hint=(field:string)=>errors[field]?<small className="saas-field-error" id={`signup-${field}-error`} role="alert">{errors[field]}</small>:null;
 const fieldNames:Record<string,string>={name:'Business name',slug:'Workspace address',registration_number:'Registration number (optional)',category:'Business category',address:'Business address (optional)',email:'Business email',phone:'Phone number (optional)'};
 const state=(field:string)=>({'aria-label':fieldNames[field],'aria-invalid':!!errors[field],'aria-describedby':[field==='slug'?'signup-address-help':'',errors[field]?`signup-${field}-error`:''].filter(Boolean).join(' ')||undefined});
 return <main className="platform-root platform-main saas-main"><header className="saas-heading"><Link href="/workspaces">← Your workspaces</Link><span className="eyebrow">A WORKSPACE FOR YOUR BUSINESS</span><h1>Your company.<br/>Room to grow.</h1><p>Choose room for your team. Set up your business in three simple steps.</p></header>
 {!plans.length?<section className="platform-panel"><h2>Registration is opening soon.</h2><p>Company plans are being configured. Existing workspaces remain available.</p><Link href="/workspaces" className="button">Open your workspaces</Link></section>:
 <form ref={formRef} method="post" noValidate onSubmit={async e=>{
  e.preventDefault();if(inflight.current)return;setMessage('');setAlternative('');const f=new FormData(e.currentTarget);
  if(!registrationKey.current){try{registrationKey.current=sessionStorage.getItem('saas-registration-key');}catch{}registrationKey.current||=crypto.randomUUID();try{sessionStorage.setItem('saas-registration-key',registrationKey.current);}catch{}}
  const address=workspaceAddress(slug||name),parsed=onboardInput.safeParse({key:registrationKey.current,name,slug:address,plan_id:selected,registration_number:String(f.get('registration_number')||''),category:String(f.get('category')||''),address:String(f.get('address')||''),email:String(f.get('email')||'').trim(),phone:String(f.get('phone')||''),primary});setSlug(address);
  if(!parsed.success){const fields:Record<string,string>={};for(const issue of parsed.error.issues)fields[String(issue.path[0])]||=issue.message;showErrors(fields);return;}
  const password=String(f.get('account_password')||''),confirmation=String(f.get('account_password_confirmation')||'');
  if(password||confirmation){if(password.length<10||password.length>100){showErrors({account_password:'Use 10 to 100 characters for your sign-in password.'});return;}if(password!==confirmation){showErrors({account_password_confirmation:'Enter the same password again.'});return;}}
  inflight.current=true;setBusy(true);setErrors({});
  try{
   if(password){const response=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'update-password',password})});const result=await response.json();if(!response.ok)throw Error(result.error||'Your sign-in password could not be updated. Please try again.');const first=formRef.current?.elements.namedItem('account_password'),second=formRef.current?.elements.namedItem('account_password_confirmation');if(first instanceof HTMLInputElement)first.value='';if(second instanceof HTMLInputElement)second.value='';}
   const r=await fetch('/api/saas',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(parsed.data)}),d=await r.json();
   if(!r.ok){if(d.fields){showErrors(d.fields);if(d.fields.slug)setAlternative(`${address.slice(0,58).replace(/-+$/,'')}-2`);return;}throw Error(d.error||'We could not create your workspace. Your details are still here; try again.');}
   try{sessionStorage.removeItem('saas-registration-key');}catch{}registrationKey.current=null;router.push(d.redirect);router.refresh();
  }catch(e){setMessage(e instanceof TypeError?'Your connection was interrupted. Your details are still here. Press Create company workspace again to safely check the same request.':e instanceof Error?e.message:'Keep this page open and try again.');}finally{inflight.current=false;setBusy(false);}
 }}>
 <fieldset className="saas-plan-picker" disabled={busy}><legend>1. Choose your plan</legend><p>Each plan includes a private company workspace and file storage. Choose a staff limit with room to grow.</p><div className="saas-plan-grid">{plans.map(p=>{const published=prices.filter(v=>v.plan_id===p.id&&v.available),monthly=published.find(v=>v.months===1),best=monthly||published.reduce<SaasPrice|undefined>((a,b)=>!a||b.amount_kobo/b.months<a.amount_kobo/a.months?b:a,undefined);return <label className="saas-plan-card" data-selected={selected===p.id} key={p.id}>
  <span className="saas-choice"><input name="plan" type="radio" aria-label={p.name} value={p.id} checked={selected===p.id} onChange={()=>{setSelected(p.id);clear('plan_id');}}/>{p.name}</span><p>{p.description}</p>
  <strong>{best?`${money(best.amount_kobo/best.months)} / month${monthly?'':' equivalent'}`:p.trial_days?`${p.trial_days} days free`:'Paid renewal is being set up'}</strong>
  <span><Check size={15}/>Up to {p.employee_limit.toLocaleString('en-NG')} staff</span><span><Check size={15}/>{storageSize(p.storage_bytes)} private file storage</span><span><Check size={15}/>{p.trial_days?`${p.trial_days}-day free trial · no card needed`:'Payment required before you start'}</span>
  {published.filter(v=>v.months!==1).map(v=><small key={v.id}>{cycleName(v.months)} · {money(v.amount_kobo)}</small>)}{!best&&p.trial_days>0&&<small>Paid renewal will be available once this plan’s price is published.</small>}
 </label>;})}</div>{hint('plan_id')}<small>Staff limits include your administrator and active or invited staff. Storage covers private uploaded company files.</small></fieldset>
 <div className="platform-grid"><section className="platform-panel"><h2>2. Your business details</h2>
 <label>Business name<input name="name" value={name} onChange={e=>{const next=e.target.value;setName(next);clear('name');if(!custom){setSlug(suggest(next));clear('slug');}}} minLength={2} maxLength={100} required autoComplete="organization" placeholder="For example, Nexzek Technologies" {...state('name')}/>{hint('name')}</label>
 <label>Workspace address<input name="slug" value={slug} onChange={e=>{setSlug(workspaceAddress(e.target.value,false));setCustom(!!e.target.value);clear('slug');}} onBlur={()=>{if(!slug){setSlug(suggest(name));setCustom(false);}else setSlug(workspaceAddress(slug));}} minLength={2} maxLength={60} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder={example} {...state('slug')}/></label>
 <small className="saas-address-preview">Your workspace: /company/{slug||example}</small>
 <div className="saas-address-guidelines" id="signup-address-help">
  <strong>Workspace address guidelines:</strong>
  <ol>
   <li>Use lowercase: <code>nexzekhub</code> instead of <code>Nexzekhub</code></li>
   <li>Use a hyphen (<code>-</code>) instead of spaces or slashes to separate words</li>
   <li>Only lowercase letters (<code>a-z</code>), numbers (<code>0-9</code>), and hyphens (<code>-</code>) are allowed (e.g. <code>your-company</code>)</li>
  </ol>
 </div>
 {hint('slug')}
 {alternative&&<button className="small-button" type="button" onClick={()=>{setSlug(alternative);setCustom(true);clear('slug');}}>Try {alternative}</button>}
 <div className="platform-form-row"><label>Registration number (optional)<input name="registration_number" maxLength={100} placeholder="For example, RC 1234567" {...state('registration_number')} onChange={()=>clear('registration_number')}/>{hint('registration_number')}</label><label>Business category<input name="category" maxLength={100} placeholder="Retail, Distribution or Services" minLength={2} required list="business-categories" {...state('category')} onChange={()=>clear('category')}/><datalist id="business-categories">{['Retail','Wholesale','Distribution','Manufacturing','Food and hospitality','Professional services','Technology','Other'].map(v=><option key={v} value={v}/>)}</datalist>{hint('category')}</label></div>
 <label>Business address (optional)<textarea name="address" maxLength={500} autoComplete="street-address" placeholder="Shop number, street, city and state" {...state('address')} onChange={()=>clear('address')}/>{hint('address')}</label>
 <div className="platform-form-row"><label>Business email<input name="email" type="email" defaultValue={email} required autoComplete="email" placeholder="owner@yourbusiness.com" {...state('email')} onChange={()=>clear('email')}/>{hint('email')}</label><label>Phone number (optional)<input name="phone" type="tel" maxLength={40} autoComplete="tel" placeholder="08012345678" {...state('phone')} onChange={()=>clear('phone')}/>{hint('phone')}</label></div>
 <p>Sign in later with <strong>{email}</strong> and your account password.</p><label>Set a new sign-in password (optional)<PasswordInput name="account_password" label="new sign-in password" minLength={10} maxLength={100} autoComplete="new-password" aria-invalid={!!errors.account_password} aria-describedby={errors.account_password?'signup-account_password-error':undefined} onChange={()=>clear('account_password')}/>{hint('account_password')}</label><label>Confirm new sign-in password<PasswordInput name="account_password_confirmation" label="confirmed sign-in password" maxLength={100} autoComplete="new-password" aria-invalid={!!errors.account_password_confirmation} aria-describedby={errors.account_password_confirmation?'signup-account_password_confirmation-error':undefined} onChange={()=>clear('account_password_confirmation')}/>{hint('account_password_confirmation')}</label>
 </section><section className="platform-panel"><h2>3. Make it yours</h2><label>Your business colour<input type="color" value={primary} onChange={e=>setPrimary(e.target.value)}/></label>
 <div className="saas-brand-preview" style={{borderColor:primary}}><Building2 color={primary} size={36}/><h3>{name||'Your business'}</h3><span style={{background:primary,color:'#fff'}}>Your workspace</span></div>
 {current&&<div className="saas-plan-summary"><strong>{current.name}</strong><p>Up to {current.employee_limit.toLocaleString('en-NG')} staff · {storageSize(current.storage_bytes)} private file storage</p><p>{current.trial_days?`Start with ${current.trial_days} days free. No card is needed today.`:'Choose a payment option in company settings after registration.'}</p></div>}
 <p>After signup, we’ll guide you through adding products, locations and staff.</p><p>You’ll manage this company with: <strong>{email}</strong></p>
 {message&&<p className="info-message" role="alert">{message}</p>}<button className="button" disabled={busy||!selected}>{busy?'Creating your company…':'Create company workspace'}<ArrowRight size={17}/></button>
 <p className="help-text">Payments are made securely through Paystack in Account &amp; billing. Creating a workspace does not charge your account.</p></section></div>
 </form>}</main>;
}
