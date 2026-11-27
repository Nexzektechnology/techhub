/** Familiar examples for business users. Never display a regular expression. */
export function workspaceAddress(value:string,final=true){const normalized=value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+/,'').slice(0,60);return final?normalized.replace(/-+$/,''):normalized;}
export function storageSize(bytes:number){if(bytes>=1073741824)return `${new Intl.NumberFormat('en-NG',{maximumFractionDigits:1}).format(bytes/1073741824)} GB`;if(bytes>=1048576)return `${new Intl.NumberFormat('en-NG',{maximumFractionDigits:1}).format(bytes/1048576)} MB`;if(bytes>=1024)return `${Math.ceil(bytes/1024)} KB`;return `${bytes} bytes`;}
type Field={label:string;name:string;value:string;type:string;validity:Pick<ValidityState,'valueMissing'|'typeMismatch'|'patternMismatch'|'tooShort'|'tooLong'|'rangeUnderflow'|'rangeOverflow'|'stepMismatch'|'badInput'>;min?:string;max?:string;minLength?:number;maxLength?:number;step?:string;tagName?:string};
export function fieldGuidance(f:Field){
 const label=f.label.replace(/\s+/g,' ').trim().replace(/[*:]+$/,'')||'this field',lower=label.toLowerCase(),value=f.value.trim(),v=f.validity;
 if(v.valueMissing){
  if(f.type==='checkbox')return `Tick “${label}” to confirm before continuing.`;
  if(f.type==='file')return `Choose a file to upload using “${label}”.`;
  if(f.tagName==='SELECT')return `Choose ${lower} from the list.`;
  if(/company name|business name/.test(lower))return 'Enter your business name, for example Nexzek Technologies.';
  if(/slug|workspace address|url name/.test(lower))return 'Enter a short name for your workspace address, for example nexzek-technologies.';
  if(/email/.test(lower))return 'Enter an email address you can open, for example owner@yourbusiness.com.';
  if(/category/.test(lower))return 'Tell us what your business does, for example Retail, Distribution or Services.';
  if(/reason|note|evidence/.test(lower))return `Explain ${lower} in a short sentence, for example “Counted and checked the goods at the Lagos shop.”`;
  if(f.type==='number')return `Enter ${lower}${f.min?`, starting from ${f.min}`:''}${f.max?` and no more than ${f.max}`:''}.`;
  if(f.type==='date')return `Choose the date for ${lower}.`;
  return `Enter ${lower}${f.minLength&&f.minLength>1?` using at least ${f.minLength} characters`:''}.`;
 }
 if(v.typeMismatch&&f.type==='email'){const example=value.includes('@')?`${value.split('@')[0]||'owner'}@yourbusiness.com`:`${value.replace(/[^a-z0-9._-]/gi,'').toLowerCase()||'owner'}@yourbusiness.com`;return `Enter a complete email address with @ and a domain, for example ${example}.`;}
 if(v.typeMismatch&&f.type==='url')return `Enter a full web address, for example https://yourbusiness.com.`;
 if(v.patternMismatch){
  if(/slug|workspace address|url name/.test(lower)||f.name==='slug')return `Use small letters, numbers and hyphens for this address. Try “${workspaceAddress(value)||'your-business'}”.`;
  if(/imei/.test(lower))return `Enter all 15 digits of the IMEI, including any zeros at the beginning. You entered ${value.replace(/\D/g,'').length} digits.`;
  if(/phone/.test(lower))return 'Enter a complete phone number, for example 08012345678 or +2348012345678.';
  if(/colou?r/.test(lower))return 'Choose a colour using the colour picker, or enter a colour such as #2457C5.';
  if(/account code/.test(lower))return `Use 4 to 10 numbers for the account code, for example 6010. You entered “${value}”.`;
  if(/refund id/.test(lower))return 'Enter the numbers from the processed Paystack refund ID, for example 12345678. Find this ID on the completed refund in Paystack.';
  return `Check ${lower} and follow the example shown beside it. Remove any extra spaces or unsupported symbols.`;
 }
 if(v.tooShort)return `Add ${Math.max(1,(f.minLength||0)-f.value.length)} more character${(f.minLength||0)-f.value.length===1?'':'s'} to ${lower}. Use at least ${f.minLength} in total.`;
 if(v.tooLong)return `Shorten ${lower} to ${f.maxLength} characters. You entered ${f.value.length}.`;
 if(v.rangeUnderflow)return f.type==='date'?`Choose ${f.min} or a later date for ${lower}.`:`Enter ${f.min} or more for ${lower}. You entered ${value}.`;
 if(v.rangeOverflow)return f.type==='date'?`Choose ${f.max} or an earlier date for ${lower}.`:`Enter ${f.max} or less for ${lower}. You entered ${value}.`;
 if(v.stepMismatch)return f.step==='1'||!f.step?`Use a whole number for ${lower}, for example ${Number.isFinite(Number(value))?Math.round(Number(value)):1}.`:`Use increments of ${f.step} for ${lower}${f.step==='0.01'?', for example 1500.50':''}.`;
 if(v.badInput)return f.type==='date'?'Choose a complete day, month and year using the date picker.':`Enter a number for ${lower}, for example ${f.min||'1'}.`;
 return `Check ${lower} and follow the example beside it.`;
}
