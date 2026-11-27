'use client';
import {useEffect} from 'react';
import {fieldGuidance} from '@/lib/form-guidance';
/** Give native validation useful wording throughout the existing application. */
export function FriendlyFormValidation(){useEffect(()=>{
 const isField=(el:EventTarget|null):el is HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement=>el instanceof HTMLInputElement||el instanceof HTMLSelectElement||el instanceof HTMLTextAreaElement;
 function invalid(e:Event){const el=e.target;if(!isField(el))return;el.setCustomValidity('');if(el.validity.valid)return;
  const label=el.getAttribute('aria-label')||Array.from(el.labels?.[0]?.childNodes||[]).filter(n=>n.nodeType===Node.TEXT_NODE).map(n=>n.textContent).join(' ').trim()||el.getAttribute('placeholder')||el.name.replaceAll('_',' ');
  el.setCustomValidity(fieldGuidance({label,name:el.name,value:el.value,type:el.type,validity:el.validity,tagName:el.tagName,...(el instanceof HTMLInputElement?{min:el.min,max:el.max,step:el.step,minLength:el.minLength,maxLength:el.maxLength}:el instanceof HTMLTextAreaElement?{minLength:el.minLength,maxLength:el.maxLength}:{})}));
 }
 function clear(e:Event){if(isField(e.target))e.target.setCustomValidity('');}
 document.addEventListener('invalid',invalid,true);document.addEventListener('input',clear,true);document.addEventListener('change',clear,true);
 return()=>{document.removeEventListener('invalid',invalid,true);document.removeEventListener('input',clear,true);document.removeEventListener('change',clear,true);};
 },[]);return null;}
