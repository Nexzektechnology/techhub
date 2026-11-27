import {z} from 'zod';
const id=z.string().min(1).max(100),money=z.number().int().min(0).max(100_000_000_000);
export const posItem=z.object({product_id:id,quantity:z.number().int().min(1).max(50),expected_price_kobo:money.min(1).max(1_000_000_000),unit_price_kobo:money.min(1).max(1_000_000_000).optional(),expected_tracking_mode:z.enum(['none','serial']).optional(),unit_ids:z.array(z.uuid()).max(50).optional(),options:z.record(z.string().max(60),z.string().max(80)).default({})}).strict();
export const posTender=z.object({method:z.enum(['cash','bank_transfer','pos_terminal']),amount_kobo:money.min(1),tendered_kobo:money.min(1).optional(),reference:z.string().trim().max(150).default(''),received:z.literal(true)}).strict();
export const posCommand=z.discriminatedUnion('action',[
 z.object({key:z.uuid(),action:z.literal('register'),data:z.object({warehouse_id:id,name:z.string().trim().min(2).max(100)}).strict()}).strict(),
 z.object({key:z.uuid(),action:z.literal('open'),data:z.object({register_id:z.uuid(),opening_kobo:money}).strict()}).strict(),
 z.object({key:z.uuid(),action:z.literal('close'),data:z.object({session_id:z.uuid(),counted_kobo:money,note:z.string().trim().min(5).max(500)}).strict()}).strict(),
 z.object({key:z.uuid(),action:z.literal('sale'),data:z.object({warehouse_id:id,session_id:z.uuid(),channel:z.enum(['pos','physical_store','wholesale','field','direct','b2b']).default('pos'),customer_id:z.uuid().optional(),hold_id:z.uuid().optional(),expected_total_kobo:money.min(1).optional(),items:z.array(posItem).min(1).max(50),tenders:z.array(posTender).max(10),approval_note:z.string().trim().max(500).default('')}).strict()}).strict(),
 z.object({key:z.uuid(),action:z.literal('payment'),data:z.object({sale_id:z.uuid(),session_id:z.uuid(),tenders:z.array(posTender).min(1).max(10)}).strict()}).strict(),
 z.object({key:z.uuid(),action:z.literal('hold'),data:z.object({warehouse_id:id,label:z.string().trim().min(2).max(100),items:z.array(posItem).min(1).max(50),customer_id:z.uuid().optional(),channel:z.enum(['pos','physical_store','wholesale','field','direct','b2b']).default('pos')}).strict()}).strict(),
 z.object({key:z.uuid(),action:z.literal('return'),data:z.object({sale_id:z.uuid(),session_id:z.uuid(),verified:z.literal(true),reason:z.string().trim().min(10).max(500),items:z.array(z.object({item_id:z.uuid(),quantity:z.number().int().min(1).max(50),unit_ids:z.array(z.uuid()).max(50).optional(),new_units:z.array(z.object({serial:z.string().trim().min(1).max(100).optional(),imei:z.string().regex(/^[0-9]{15}$/).optional()}).strict().refine(u=>!!u.serial||!!u.imei,'Scan a serial or IMEI')).max(50).optional(),disposition:z.enum(['resellable','damaged'])}).strict()).min(1).max(50),refund_method:z.enum(['cash','bank_transfer','pos_terminal']).optional(),refund_confirmed:z.boolean().default(false),reference:z.string().trim().max(150).default('')}).strict()}).strict(),
 z.object({key:z.uuid(),action:z.literal('credit'),data:z.object({customer_id:z.uuid(),limit_kobo:money,terms_days:z.number().int().min(0).max(365)}).strict()}).strict(),
 z.object({key:z.uuid(),action:z.literal('tax'),data:z.object({tax_bps:z.number().int().min(0).max(10000),label:z.string().trim().min(2).max(60)}).strict()}).strict(),
]);
export type PosCommand=z.infer<typeof posCommand>;
export type PosSale={id:string;reference:string;warehouse_id:string;session_id:string;created_at:string;buyer:{name:string;email:string;phone:string};method:string;status:string;total_kobo:number;subtotal_kobo:number;discount_kobo:number;tax_kobo:number;tax_label:string;paid_kobo:number;returned_kobo:number;balance_kobo:number;due_date:string|null;channel:string;items:{id:string;product_id:string;name:string;quantity:number;price_kobo:number;options:Record<string,string>;tax_kobo:number;serial_tracked?:boolean;current_tracking_mode?:'none'|'serial';serials?:{id:string;serial:string|null;imei:string|null;identified_on_return?:boolean;return_eligible?:boolean}[]}[];tenders:{id:string;method:string;amount_kobo:number;reference:string;confirmation:string;created_at:string}[];returns:{id:string;amount_kobo:number;refund_kobo:number;created_at:string;items:{item_id:string;quantity:number;disposition:string}[]}[]};
export type PosSnapshot={selected_sale?:PosSale;inventory_available?:boolean;affiliates_available?:boolean;finance_available?:boolean;access:string;can_configure:boolean;can_finance:boolean;warehouses:{id:string;name:string}[];registers:{id:string;warehouse_id:string;name:string}[];sessions:{id:string;register_id:string;cashier_id:string;opening_kobo:number;opened_at:string;closed_at:string|null;counted_kobo:number|null;expected_kobo:number|null}[];products:{id:string;warehouse_id:string;name:string;sku:string|null;barcode:string|null;price_kobo:number;wholesale_kobo:number|null;tracking_mode?:'none'|'serial';options:Record<string,string[]>;available:number}[];customers:{id:string;name:string;phone:string}[];holds:{id:string;label:string;warehouse_id:string;cart:{items:z.infer<typeof posItem>[];customer_id?:string;channel?:string}}[];sales:PosSale[];sale_count:number;tax:{tax_bps?:number;tax_label?:string}};
export type PosOutstandingSales = {
  sales: {
    id: string;
    reference: string;
    warehouse_id: string;
    warehouse_name: string;
    customer_name: string;
    due_date: string | null;
    balance_kobo: number;
  }[];
  count: number;
};
export const posFilters=z.object({
  sale:z.uuid().optional(),warehouse:z.preprocess(v=>v===''?undefined:v,id.optional()),
  q:z.string().trim().max(100).default(''),page:z.coerce.number().int().min(1).max(100000).default(1),
  view:z.enum(['collection','payments','setup']).optional(),
});
export type PosFilters = z.infer<typeof posFilters>;
