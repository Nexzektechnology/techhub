import Form from 'next/form';
import Link from 'next/link';
import {Search} from 'lucide-react';
import {money} from '@/lib/types';
import type {PosFilters,PosOutstandingSales} from '@/lib/tenant-pos';

export function PosOutstandingRegister({base, filters, outstanding}: {
  base: string;
  filters: PosFilters;
  outstanding?: PosOutstandingSales;
}) {
  function pageLink(page: number) {
    return `${base}?${new URLSearchParams({view:'payments',q:filters.q,page:String(page)})}`;
  }

  return <section className="bos-panel">
    <div className="bos-panelHeading"><div>
      <h2>Outstanding customer sales</h2>
      <p>Open the original sale to record the amount you received.</p>
    </div></div>
    <Form action={base} className="pos-product-search">
      <input type="hidden" name="view" value="payments"/>
      <Search size={18} aria-hidden="true"/>
      <input key={filters.q} name="q" aria-label="Customer name or receipt reference" placeholder="Customer name or receipt reference" defaultValue={filters.q} maxLength={100}/>
      <button className="bos-secondary">Search</button>
    </Form>
    {!outstanding ? <p role="status" className="bos-empty">Outstanding sales could not be loaded. Try again.</p> : <>
      {outstanding.sales.length ? <div className="bos-tableWrap"><table>
        <thead><tr><th>Customer / receipt</th><th>Location</th><th>Outstanding</th><th>Payment</th></tr></thead>
        <tbody>{outstanding.sales.map(sale => {
          const query = new URLSearchParams({view:'payments',sale:sale.id,warehouse:sale.warehouse_id,q:filters.q,page:String(filters.page)});
          return <tr key={sale.id}>
            <td><strong>{sale.customer_name}</strong><small>{sale.reference}</small></td>
            <td>{sale.warehouse_name}</td>
            <td><strong>{money(sale.balance_kobo)}</strong>{sale.due_date&&<small>Due {sale.due_date}</small>}</td>
            <td><Link className="bos-rowAction" href={`${base}?${query}`}>Record payment</Link></td>
          </tr>;
        })}</tbody>
      </table></div> : <div className="bos-empty">
        <h3>{filters.q?'No matching unpaid sales':'No outstanding sales in this view'}</h3>
        {filters.q&&<Link href={`${base}?view=payments`}>Clear search</Link>}
      </div>}
      <nav className="bos-pagination" aria-label="Outstanding sales pages">
        <span>{outstanding.count} outstanding sales</span>
        {filters.page>1&&<Link href={pageLink(filters.page-1)}>Previous</Link>}
        {filters.page*25<outstanding.count&&<Link href={pageLink(filters.page+1)}>Next</Link>}
      </nav>
    </>}
  </section>;
}
