'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { canOptimize } from '@/lib/images';
import { ShoppingBag, ArrowRight, Minus, Plus, Trash2, LockKeyhole } from 'lucide-react';
import { useShop } from './shop-state';
import { money, type Address } from '@/lib/types';
import { fee } from '@/lib/validation';
import {handoffUrl} from '@/lib/cart-handoff';
type SavedAddress=Omit<Address,'email'> & {id:string};
type CheckoutIntent = { key: string; fingerprint: string; expires: number; reference?: string };
export function Cart({checkout=false,addresses=[],email='',paymentsReady=true,storeBase='',checkoutEndpoint='/api/checkout',deliveryFee,handoffOrigin}:{checkout?:boolean;addresses?:SavedAddress[];email?:string;paymentsReady?:boolean;storeBase?:string;checkoutEndpoint?:string;deliveryFee?:number;handoffOrigin?:string}) {const shop=useShop();const productsHref=storeBase||'/products',cartHref=storeBase+'/cart',checkoutHref=storeBase+'/checkout',intentKey='edge-checkout-intent'+storeBase;const router=useRouter();const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [selected,setSelected]=useState(addresses[0]?.id||'');const selectedAddress=addresses.find(a=>a.id===selected);const states=['Lagos','Ogun','Oyo','Abuja','Rivers','Other'];const [state,setState]=useState(addresses[0]?(states.includes(addresses[0].state)?addresses[0].state:'Other'):'Lagos');const [result,setResult]=useState<{reference:string;message:string;paid:boolean}|null>(null);const total=shop.state.cart.reduce((s,c)=>s+c.product.price_kobo*c.quantity,0);
  const currentIntent = useRef<CheckoutIntent | null>(null);

  async function submit(form: FormData) {
    if (busy || !paymentsReady) return;
    setBusy(true);
    setError('');
    const retryMessage = 'Checkout could not be confirmed. Try again with the same delivery details.';
    try {
      const address = Object.fromEntries(['name','email','phone','street','city','state'].map(field => [field, form.get(field)]));
      const items = shop.state.cart.map(line => ({
        product_id: line.product.id,
        expected_price_kobo: line.product.price_kobo,
        quantity: line.quantity,
        options: line.options,
      }));
      const payload = { address, coupon: form.get('coupon') || '', items };
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(payload)));
      const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      let intent = currentIntent.current;
      if (!intent) {
        try { intent = JSON.parse(sessionStorage.getItem(intentKey) || 'null'); } catch { /* Storage can be unavailable. */ }
      }
      if (!intent || intent.fingerprint !== fingerprint || !(intent.expires > Date.now())) {
        intent = { key: crypto.randomUUID(), fingerprint, expires: Date.now() + 30 * 60_000 };
      }
      currentIntent.current = intent;
      try { sessionStorage.setItem(intentKey, JSON.stringify(intent)); } catch { /* The open page can still retry. */ }
      const response = await fetch(checkoutEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: intent.key, ...payload }),
      });
      if (response.status === 401) {
        router.push('/login?next=' + encodeURIComponent(checkoutHref));
        return;
      }
      const data = await response.json().catch(() => null);
      if (!response.ok || !data) throw new Error(data?.error || retryMessage);
      if (data.url) {
        intent.reference = data.order.reference;
        try { sessionStorage.setItem(intentKey, JSON.stringify(intent)); } catch { /* Payment can proceed without storage. */ }
        window.location.assign(data.url);
        return;
      }
      currentIntent.current = null;
      try { sessionStorage.removeItem(intentKey); } catch { /* Storage can be unavailable. */ }
      if (storeBase) {
        shop.clear();
        router.push(`${storeBase}/confirmation?reference=${data.order.reference}`);
        return;
      }
      const paid = data.order.payment_status === 'paid';
      setResult({
        reference: data.order.reference,
        message: data.configuration || (paid ? 'Payment confirmed. Follow your order from your account.' : 'Order received'),
        paid,
      });
      shop.clear();
    } catch (error) {
      setError(error instanceof Error && !(error instanceof TypeError) ? error.message : retryMessage);
    } finally {
      setBusy(false);
    }
  }
  if(result)return <div className="container narrow-page"><ShoppingBag size={42}/><h1>{result.paid?'Your order is confirmed.':'Your order is reserved.'}</h1><p>{result.message}</p><p>Order reference: {result.reference}</p><Link className="button" href="/account/orders">View your order<ArrowRight size={17}/></Link></div>;
  if(!shop.state.cart.length)return <div className="container narrow-page empty-state"><ShoppingBag size={44}/><h1>A bag full of possibilities.</h1><p>Your bag is empty. Find something you love.</p><Link className="button" href={productsHref}>Explore the collection<ArrowRight size={17}/></Link></div>;
  return <div className="container catalog-page"><div className="breadcrumbs"><Link href="/">Home</Link>/ {checkout?'Checkout':'Your bag'}</div><h1>{checkout?'A few details, then it’s yours.':'Your good finds.'}</h1><nav className="checkout-steps" aria-label="Checkout progress"><Link href={cartHref} className={!checkout?'current':''}>01 · Your bag</Link><ArrowRight size={14}/><span className={checkout?'current':''}>02 · Delivery</span><ArrowRight size={14}/><span>03 · Payment</span></nav><div className="checkout-grid"><div>{checkout?<form id="checkout-form" method="post" key={selected} onSubmit={event=>{event.preventDefault();void submit(new FormData(event.currentTarget));}} className="form-panel"><h2>Delivery details</h2>{addresses.length>0&&<label className="saved-addresses">Choose a saved address<select value={selected} onChange={e=>{setSelected(e.target.value);const a=addresses.find(a=>a.id===e.target.value);setState(a&&states.includes(a.state)?a.state:a?'Other':'Lagos');}}><option value="">Use a new address</option>{addresses.map(a=><option key={a.id} value={a.id}>{a.name} · {a.street}, {a.city}</option>)}</select></label>}<div className="two-fields"><label>Full name<input name="name" defaultValue={selectedAddress?.name||''} required minLength={2} maxLength={100} autoComplete="name"/></label><label>Email<input name="email" defaultValue={email} type="email" required autoComplete="email"/></label></div><label>Phone number<input name="phone" defaultValue={selectedAddress?.phone||''} required maxLength={18} type="tel" autoComplete="tel" placeholder="080…"/></label><label>Street address<input name="street" defaultValue={selectedAddress?.street||''} required minLength={5} maxLength={250} autoComplete="street-address"/></label><div className="two-fields"><label>City<input name="city" defaultValue={selectedAddress?.city||''} required minLength={2} maxLength={80} autoComplete="address-level2"/></label><label>State<select name="state" aria-label="State" value={state} onChange={e=>setState(e.target.value)}>{states.map(s=><option key={s}>{s}</option>)}</select></label></div>{!storeBase&&<label>Coupon code<input name="coupon" maxLength={40} placeholder="Have a code?"/></label>}<p className="help-text">Stock and prices are checked on the server. Your items are reserved for 30 minutes while payment is pending.</p></form>:shop.state.cart.map(c=><article className="cart-line" key={c.key}><Image unoptimized={!canOptimize(c.product.image)} src={c.product.image} width={110} height={110} alt={c.product.name}/><div><small>{c.product.merchant_name}</small><h3><Link href={`${storeBase}/products/${c.product.slug}`}>{c.product.name}</Link></h3><p>{Object.entries(c.options).map(([k,v])=>`${k}: ${v}`).join(' · ')}</p><strong>{money(c.product.price_kobo)}</strong></div><div className="cart-line-end"><button className="icon-btn" aria-label={`Remove ${c.product.name}`} onClick={()=>shop.quantity(c.key,0)}><Trash2 size={17}/></button><div className="quantity"><button aria-label="Decrease quantity" onClick={()=>shop.quantity(c.key,c.quantity-1)}><Minus size={13}/></button><span>{c.quantity}</span><button aria-label="Increase quantity" onClick={()=>shop.quantity(c.key,c.quantity+1)}><Plus size={13}/></button></div></div></article>)}</div><aside className="order-summary"><h2>Your bag, at a glance.</h2><button type="button" className="small-button" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await shop.refreshPrices();shop.notify('Bag prices refreshed. Review your updated total.');}catch(e){setError(e instanceof Error?e.message:'Unable to refresh prices');}finally{setBusy(false);}}}>Refresh bag prices</button>{checkout&&shop.state.cart.map(c=><div key={c.key}><span>{c.quantity} × {c.product.name}</span><b>{money(c.product.price_kobo*c.quantity)}</b></div>)}<div><span>Subtotal</span><strong>{money(total)}</strong></div><div><span>Delivery</span><span>{checkout?money((deliveryFee??fee(state))):'Calculated at checkout'}</span></div><div className="summary-total"><strong>{checkout?'Estimated total':'Subtotal'}</strong><strong>{money(total+(checkout?(deliveryFee??fee(state)):0))}</strong></div>{checkout&&!paymentsReady&&<p className="info-message" role="status">Checkout is temporarily unavailable. Your bag is saved for when we’re ready.</p>}{checkout&&<Link href={cartHref} className="checkout-cart-link">Edit your bag</Link>}{error&&<p className="error-message" role="alert">{error}</p>}{handoffOrigin?<button type="button" className="button" onClick={()=>{try{window.location.assign(handoffUrl(handoffOrigin,storeBase.split('/').at(-1)||'',shop.state.cart.map(c=>({id:c.product.id,quantity:c.quantity,options:c.options}))));}catch(e){setError(e instanceof Error?e.message:'Secure checkout unavailable');}}}>Continue to secure checkout<ArrowRight size={17}/></button>:checkout?<button form="checkout-form" className="button" disabled={busy||!paymentsReady}>{busy?'Reserving your order…':'Continue to payment'}<ArrowRight size={17}/></button>:<Link href={checkoutHref} className="button">Continue to checkout<ArrowRight size={17}/></Link>}<p className="help-text"><LockKeyhole size={13}/> Browse freely. Sign in at checkout. Payments are verified securely.</p><Link className="text-button" href={productsHref}>Keep discovering</Link></aside></div></div>;
}
