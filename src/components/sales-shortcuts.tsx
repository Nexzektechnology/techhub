import Link from 'next/link';
import {ArrowUpRight, HandCoins, PackageCheck, Smartphone} from 'lucide-react';

export function SalesShortcuts({slug, collection, payments, partners}: {
  slug: string;
  collection: boolean;
  payments: boolean;
  partners: boolean;
}) {
  if (!collection && !payments && !partners) return null;

  const base = `/company/${slug}`;
  return <nav className="sales-shortcuts" aria-label="Collections and payments">
    {collection && <Link href={`${base}/pos?view=collection`}>
      <Smartphone size={20} aria-hidden="true"/>
      <span><strong>Record phone collection</strong><small>Record the handover, any money received, and the balance due.</small></span>
      <ArrowUpRight size={15} aria-hidden="true"/>
    </Link>}
    {payments && <Link href={`${base}/pos?view=payments`}>
      <HandCoins size={20} aria-hidden="true"/>
      <span><strong>Record customer payment</strong><small>Find an unpaid sale by customer name or receipt reference.</small></span>
      <ArrowUpRight size={15} aria-hidden="true"/>
    </Link>}
    {partners && <Link href={`${base}/affiliates`}>
      <PackageCheck size={20} aria-hidden="true"/>
      <span><strong>Partner collections &amp; payments</strong><small>Open a reseller or affiliate release to record handover or payment.</small></span>
      <ArrowUpRight size={15} aria-hidden="true"/>
    </Link>}
  </nav>;
}
