import {test,expect} from '@playwright/test';

test('records a serialized phone collection and applies later payments to its receipt',async({page,context,baseURL})=>{
  test.setTimeout(180000);
  await context.route('https://**/*',route=>route.abort());
  await page.goto('/login');
  await page.getByLabel('Email address').fill('b@tenant.example');
  await page.getByLabel('Password',{exact:true}).fill('tenant-test-password');
  await page.getByRole('button',{name:/^Sign in/}).click();
  await expect(page).toHaveURL(/\/workspaces$/);

  const company='/company/tenant-b',api='/api/tenant/tenant-b';
  const suffix=crypto.randomUUID().slice(0,8);
  const customerName=`Device Collection Customer ${suffix}`;
  const serial=`DEMO-COLLECTION-${suffix}`;
  const imei=`01${String(Date.now()).padStart(13,'0')}`;
  const pos=await (await page.request.get(api+'/pos')).json();
  const warehouse=pos.warehouses.find((row:{name:string})=>row.name==='B Main Warehouse').id;
  async function command(area:string,action:string,data:unknown) {
    const response=await page.request.post(`${api}/${area}`,{
      headers:{origin:baseURL!},
      data:{...(area==='commerce'?{}:{key:crypto.randomUUID()}),action,data},
    });
    expect(response.ok(),await response.text()).toBe(true);
    return (await response.json()).data;
  }
  const category=await command('commerce','category',{name:`Collection Test Phones ${suffix}`});
  const details={name:`Collection Test Smartphone ${suffix}`,slug:`collection-test-smartphone-${suffix}`,category_id:category.id,price_kobo:10000,image:'/window.svg',options:{}};
  const product=await command('commerce','product',{...details,active:false});
  await command('business','stock',{product_id:product.id,warehouse_id:warehouse,delta:1,classification:'opening',reason:'Fixture opening quantity for one verified phone'});
  await command('inventory','enroll',{product_id:product.id,warehouse_id:warehouse,units:[{serial,imei}],reference:'DEMO-COLLECTION',note:'Verified the demo phone and its original identifiers',verified:true});
  await command('inventory','activate',{product_id:product.id,note:'Verified all one unit of the demo opening quantity',verified:true});
  await command('commerce','product',{...details,id:product.id,active:true});
  const buyer=await command('business','customer',{name:customerName,phone:'08012345678'});
  await command('pos','credit',{customer_id:buyer.id,limit_kobo:20000,terms_days:14});
  const register=await command('pos','register',{warehouse_id:warehouse,name:`Phone Collection Test Counter ${suffix}`});
  const session=await command('pos','open',{register_id:register.id,opening_kobo:0});

  await page.goto(company);
  await page.getByRole('link',{name:/^Record phone collection/}).click();
  await expect(page.getByRole('heading',{name:'Record phone collection'})).toBeVisible();
  await page.getByRole('button',{name:new RegExp(`^${details.name}`)}).click();
  await page.getByRole('checkbox',{name:`Select ${serial}`,exact:true}).check();
  await page.getByRole('button',{name:'Add selected units',exact:true}).click();
  await page.getByLabel('Sale customer').selectOption(buyer.id);
  await page.getByLabel('Allow credit balance').check();
  await page.getByLabel('Payment amount 1',{exact:true}).fill('40');
  await page.getByLabel('Payment received 1',{exact:true}).check();
  const collection=page.getByRole('button',{name:'Record phone collection',exact:true});
  await expect(collection).toBeDisabled();
  await page.getByLabel('I handed over these phones to the selected customer').check();
  await collection.click();
  await expect(page.getByRole('status')).toContainText('Phone collection recorded');
  const receipt=page.locator('.pos-receipt');
  await expect(receipt).toContainText(serial);
  await expect(receipt).toContainText(imei);
  await expect(receipt.locator('.pos-grand-total')).toContainText('₦60');
  const saleReference=(await page.locator('.pos-sale-detail .bos-panelHeading p').textContent())!;

  await page.goto(company);
  await page.getByRole('link',{name:/^Record customer payment/}).click();
  const search=page.getByLabel('Customer name or receipt reference');
  await search.fill(customerName);
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('q')===customerName);
  const saleRow=page.getByRole('row').filter({hasText:saleReference});
  await expect(saleRow).toContainText('₦60');
  await saleRow.getByRole('link',{name:'Record payment',exact:true}).click();
  const payment=page.locator('#record-customer-payment');
  for(const [amount,balance] of [['20','40'],['40','0']]){
    await payment.getByLabel('Amount received (NGN)').fill(amount);
    await payment.getByLabel('Payment was actually received').check();
    await payment.getByRole('button',{name:'Record received payment'}).click();
    if(balance==='0')await expect(payment).toHaveCount(0);
    else await expect(payment.getByLabel('Amount received (NGN)')).toHaveAttribute('max',balance);
  }
  await expect(receipt.locator('.pos-grand-total')).toContainText('₦0');
  await page.getByRole('link',{name:'Back to outstanding sales'}).click();
  await expect(page.getByRole('heading',{name:'No matching unpaid sales'})).toBeVisible();
  await command('pos','close',{session_id:session.id,counted_kobo:10000,note:'All three test payments balanced with the physical drawer'});
});
