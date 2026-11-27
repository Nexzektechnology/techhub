import {ZodError} from 'zod';
const names:Record<string,string>={unit_ids:'units',new_units:'inspected units',warehouse_id:'warehouse',product_id:'product',item_id:'sale item',customer_id:'customer',affiliate_id:'partner',amount_kobo:'amount',quantity:'quantity',delta:'stock change',note:'note',reason:'reason',verified:'that you physically checked the goods',confirmed:'this completed event',received:'that the payment was actually received',refund_confirmed:'that the refund has been completed'};
export function friendlyError(error:unknown,fallback='Check the details and try again.'){
 if(error instanceof ZodError){const messages=error.issues.map(issue=>{
  const key=String([...issue.path].reverse().find(p=>typeof p==='string'&&p!=='data')||'details'),label=names[key]||key.replace(/_(id|kobo)$/,'').replaceAll('_',' '),currency=key.endsWith('_kobo'),value=(n:number|bigint)=>currency?new Intl.NumberFormat('en-NG',{style:'currency',currency:'NGN'}).format(Number(n)/100):String(n);
  // Retain deliberately written business instructions from a schema.
  if(!/^(Too (small|big)|Invalid (input|option|string|email|UUID|url|date|ISO)|Unrecognized key|Required)/i.test(issue.message))return issue.message;
  switch(issue.code){
   case 'too_small':return issue.origin==='string'?`Use at least ${issue.minimum} characters for ${label}.`:issue.origin==='array'?`Choose at least ${issue.minimum} ${Number(issue.minimum)===1?label.replace(/units$/,'unit').replace(/items$/ ,'item'):label}.`:`Enter ${value(issue.minimum)} or more for ${label}.`;
   case 'too_big':return issue.origin==='string'?`Shorten ${label} to ${issue.maximum} characters.`:issue.origin==='array'?`Use no more than ${issue.maximum} ${label} in one entry.`:`Enter ${value(issue.maximum)} or less for ${label}.`;
   case 'invalid_type':return issue.expected==='int'?`Use a whole number for ${label}, for example 1.`:issue.expected==='number'?`Enter a number for ${label}.`:`Enter ${label} before continuing.`;
   case 'invalid_format':return issue.format==='email'?'Enter a complete email address, for example owner@yourbusiness.com.':issue.format==='uuid'?key==='key'?'Keep this page open and try the same operation again.':`Choose ${label} again from the list.`:/date|time/.test(issue.format)?`Choose a valid date for ${label} using the date picker.`:`Check ${label} using the example shown beside it.`;
   case 'invalid_value':return issue.values.length===1&&issue.values[0]===true?`Confirm ${label} before continuing.`:`Choose ${label} from the available options.`;
   case 'unrecognized_keys':return 'Refresh this form, then enter your details again.';
   case 'custom':return key==='delta'?'Enter a non-zero stock change, for example 2 for goods received or -1 for a verified shortage.':`Check ${label} and follow the instructions beside it.`;
   default:return `Check ${label} and try again.`;
  }
 });return [...new Set(messages)].slice(0,3).join(' ');}
 if(error instanceof Error){if(error.message==='Forbidden')return 'Your account cannot do this for this business location. Ask your company administrator to review your access.';if(error.message==='Authentication required')return 'Sign in to your business account, then return to this page.';return error.message;}
 return fallback;
}
