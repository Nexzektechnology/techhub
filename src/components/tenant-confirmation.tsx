'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useShop} from './shop-state';
import {money,type Order} from '@/lib/types';
import {cartKey} from '@/lib/shopping-storage';

export function TenantConfirmation({slug,order:initial}:{slug:string;order:Order}) {
  const [order,setOrder] = useState(initial);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const {clear} = useShop();
  const paid = order.payment_status === 'paid';

  useEffect(() => {
    if (!paid) return;
    const key = `edge-checkout-intent/store/${slug}`;
    try {
      const intent = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (!intent || (intent.reference && intent.reference !== order.reference)) return;
      const cleared = clear(cart => cart.length === order.items.length && order.items.every(item =>
        cart.some(line => line.key === cartKey(item.product_id, item.options) && line.quantity === item.quantity)
      ));
      if (intent.reference || cleared) sessionStorage.removeItem(key);
    } catch { /* Payment remains confirmed if browser storage is unavailable. */ }
  }, [paid, order.reference, order.items, slug, clear]);

  async function verify() {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(`/api/tenant/${slug}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference: order.reference }),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      setOrder(data.order);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Verification unavailable');
    } finally {
      setBusy(false);
    }
  }

  return <div className="container narrow-page"><span className="eyebrow muted">YOUR ORDER</span><h1>{paid?'Payment confirmed.':'Verify your payment.'}</h1><p>{order.reference}</p><p>{money(order.total_kobo)} · {order.status.replaceAll('_',' ')}</p>{message&&<p className="info-message" role="status">{message}</p>}{!paid&&<button className="button" disabled={busy} onClick={verify}>{busy?'Checking…':'Verify with payment provider'}</button>}<p>Payment redirects alone do not confirm an order. Keep your reference for support.</p><Link className="text-button" href={`/store/${slug}`}>Return to this store</Link></div>;
}
