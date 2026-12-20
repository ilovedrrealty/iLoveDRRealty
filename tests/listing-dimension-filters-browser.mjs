// Actual compiled UI against bounded synthetic responses. Real SQL behavior is verified separately by backend tests.
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import {readFile,writeFile,realpath,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {chromium} from '/browser-deps/node_modules/playwright-core/index.mjs'
assert.equal(process.env.GITHUB_ACTIONS,'true');assert.equal(process.env.GITHUB_REPOSITORY,'ilovedrrealty/iLoveDRRealty');assert.match(process.env.GITHUB_SHA,/^[a-f0-9]{40}$/)
const WEB='http://127.0.0.1:4175',API='http://127.0.0.1:8918',ROOT='/work/apps/dashboard/dist'
const copies=Object.fromEntries(await Promise.all(['en','es'].map(async l=>[l,JSON.parse(await readFile(`/work/apps/dashboard/src/locale/${l}/realtor.json`,'utf8')).sale_catalog])))
const ID=n=>'30000000-0000-4000-8000-'+String(n).padStart(12,'0')
const row=(n,area_sqft,bathrooms)=>({id:ID(n),status:'active',transaction:'sale',title:`Synthetic property ${n}`,location:'Cabarete',type:'villa',price:'200000.00',currency:'USD',bedrooms:3,bathrooms,area_sqft,images:[]})
const positive=Array.from({length:25},(_,n)=>row(n+1,1000,2.5)),all=[row(26,null,null),row(27,0,0),...positive]
const ROOT_GET=new Set(['/auth/me','/messaging/unread','/listings/filter-options'])
let requests=[],options=0,refused=0,malformed=0,unexpected=0,pageErrors=0,externalBlocked=0
const fmt=(text,values)=>text.replace(/\{\{(\w+)\}\}/g,(_,key)=>String(values[key]))
function json(res,status,data){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','pragma':'no-cache'});res.end(JSON.stringify(data))}
async function api(req,res){
 const u=new URL(req.url,API);assert.equal(req.headers.host,'127.0.0.1:8918');assert.equal(req.method,'GET')
 if(req.headers.origin){assert.equal(req.headers.origin,WEB);res.setHeader('access-control-allow-origin',WEB);res.setHeader('access-control-allow-credentials','true')}
 if(ROOT_GET.has(u.pathname)){
  assert.equal(u.search,'')
  if(u.pathname==='/auth/me')return json(res,200,{id:ID(9001),user_code:9001,email:'realtor@example.invalid',role:'realtor',display_name:'Synthetic Realtor',email_verified:true,status:'active'})
  if(u.pathname==='/messaging/unread')return json(res,200,{conversations:0,entries:0})
  options++;return json(res,200,{locations:[{value:'Cabarete',count:27}],types:[{value:'villa',count:27}]})
 }
 if(u.pathname==='/listings'){
  const q=Object.fromEntries(u.searchParams),keys=[...u.searchParams.keys()]
  assert.equal(new Set(keys).size,keys.length)
  assert(keys.every(k=>['purpose','page','page_size','region','type','beds','baths','min_area','max_area','area_unit','min_price','max_price','sort','price_currency','usd_to_dop','include_aggregates'].includes(k)))
  assert.equal(q.purpose,'sale');assert.equal(q.page_size,'24');assert.equal(q.price_currency,'USD');assert.equal(q.include_aggregates,'false');assert(['1','2'].includes(q.page))
  assert(q.region===undefined||q.region==='Cabarete');assert(q.type===undefined||q.type==='villa');assert(q.beds===undefined||q.beds==='3')
  assert(q.min_price===undefined||q.min_price==='0');assert(q.max_price===undefined||q.max_price==='250000');assert(['new','low'].includes(q.sort));assert(['59.5','60'].includes(q.usd_to_dop))
  // Three explicit owned fixtures validate UI transport/paging, not the production SQL implementation.
  let pool
  if(q.baths===undefined&&q.min_area===undefined&&q.max_area===undefined&&q.area_unit===undefined)pool=all
  else if(q.baths==='2.5'&&q.min_area==='92.90304000'&&q.max_area==='92.90304000'&&q.area_unit==='m2')pool=positive
  else if(q.baths==='0'&&q.min_area==='0'&&q.max_area===undefined&&q.area_unit==='sqft')pool=positive
  else assert.fail('Unexpected dimension transport contract')
  requests.push(q);const page=Number(q.page);return json(res,200,{items:pool.slice((page-1)*24,page*24),total:pool.length,page,page_size:24})
 }
 refused++;return json(res,405,{detail:'synthetic_unexpected_route'})
}
const asset=/^\/assets\/[A-Za-z0-9_.-]+\.(?:js|css|woff2|svg|png|webp)$/
const mimes={'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.html':'text/html'}
async function staticFile(req,res){
 const u=new URL(req.url,WEB);assert.equal(req.headers.host,'127.0.0.1:4175');assert.equal(req.method,'GET');let file
 if(u.pathname==='/'||u.pathname==='/sale-properties')file=path.join(ROOT,'index.html')
 else if(asset.test(u.pathname))file=path.join(ROOT,u.pathname.slice(1))
 else if(u.pathname==='/favicon.ico'){res.writeHead(204);return res.end()}
 else{refused++;return json(res,404,{})}
 assert((await realpath(file)).startsWith(ROOT+'/'));assert((await stat(file)).size<15*1024*1024)
 res.writeHead(200,{'content-type':mimes[path.extname(file)],'cache-control':'no-store'});res.end(await readFile(file))
}
const servers=[]
for(const [port,handler] of [[8918,api],[4175,staticFile]]){const server=http.createServer((req,res)=>Promise.resolve(handler(req,res)).catch(e=>{malformed++;console.error('FIXTURE_ERROR',e.name,e.message.slice(0,180));if(!res.headersSent)json(res,400,{detail:'synthetic_fixture_contract'});else res.destroy()}));await new Promise(r=>server.listen(port,'127.0.0.1',r));servers.push(server)}
let browser,contexts=0,closed=0,currentPage,stage='launch';const cases=[],screenshots=[],pageErrorDetails=[]
const visible=locator=>locator.waitFor({state:'visible',timeout:15000})
const frame=page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
const escaped=text=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
function field(form,c,key,role='spinbutton'){return form.getByRole(role,{name:new RegExp('^'+escaped(c[key]))})}
try{
 browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']})
 for(const language of ['en','es'])for(const width of [390,1280]){
  requests=[];options=0;stage=`${language}-${width}`
  const c=copies[language],context=await browser.newContext({viewport:{width,height:900},locale:language,timezoneId:'America/Santo_Domingo',serviceWorkers:'block'});contexts++
  await context.addInitScript(l=>{localStorage.setItem('ildr_lang',l);Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true})},language)
  await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url())
   if(r.method()==='GET'&&u.origin===WEB&&(['/','/sale-properties','/favicon.ico'].includes(u.pathname)||asset.test(u.pathname)))return route.continue()
   if(r.method()==='GET'&&u.origin===API&&(ROOT_GET.has(u.pathname)||u.pathname==='/listings'))return route.continue()
   if(r.method()==='GET'&&((u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client')||u.origin==='https://fonts.googleapis.com')){externalBlocked++;return route.abort('blockedbyclient')}
   unexpected++;return route.abort('blockedbyclient')
  })
  const page=await context.newPage();currentPage=page;page.on('pageerror',e=>{pageErrors++;if(pageErrorDetails.length<4)pageErrorDetails.push({name:e.name,message:e.message.slice(0,180)})});page.on('popup',()=>{unexpected++})
  stage=`${language}-${width}-legacy-load`;await page.goto(WEB+'/sale-properties?workspace=realtor&region=Cabarete&type=villa&beds=3&min_price=0&max_price=250000&sort=low&usd_to_dop=60',{waitUntil:'domcontentloaded'})
  const form=page.locator('form'),result=count=>page.getByText(fmt(c.results,{count}),{exact:true}),nav=page.getByRole('navigation',{name:c.pagination,exact:true})
  await visible(result(27));assert.equal(requests.length,1);assert.equal(requests[0].baths,undefined);assert.equal(requests[0].area_unit,undefined)
  assert.equal(await page.getByText(c.area_unknown,{exact:true}).count(),2)
  stage=`${language}-${width}-metric-search`;await field(form,c,'baths').fill('2.5');await field(form,c,'min_area').fill('92.90304000');await field(form,c,'max_area').fill('92.90304000')
  assert.equal(await field(form,c,'min_area').getAttribute('step'),'any');assert.equal(requests.length,1)
  await form.getByRole('button',{name:c.search,exact:true}).click();await visible(result(25))
  assert.deepEqual(Object.fromEntries(['baths','min_area','max_area','area_unit'].map(k=>[k,requests.at(-1)[k]])),{baths:'2.5',min_area:'92.90304000',max_area:'92.90304000',area_unit:'m2'})
  assert.equal(requests.at(-1).usd_to_dop,'60');assert.equal(await page.locator('article').count(),24);assert.equal(await page.getByText(c.area_unknown,{exact:true}).count(),0)
  await nav.getByRole('button',{name:c.next,exact:true}).click();await visible(page.getByRole('heading',{name:'Synthetic property 25',exact:true}))
  assert.equal(requests.at(-1).page,'2');assert.equal(requests.at(-1).min_area,'92.90304000');assert.equal(new URL(page.url()).searchParams.get('page'),'2');assert.equal(await page.locator('article').count(),1)
  stage=`${language}-${width}-unit-draft`;const beforeUnit=requests.length;await field(form,c,'area_unit','combobox').selectOption('sqft')
  assert.equal(await field(form,c,'min_area').inputValue(),'');assert.equal(await field(form,c,'max_area').inputValue(),'');await visible(page.getByText(c.area_unit_changed,{exact:true}))
  assert.equal(requests.length,beforeUnit);assert.equal(new URL(page.url()).searchParams.get('min_area'),'92.90304000')
  const recordedArea=await page.evaluate(()=>(1000).toLocaleString()),metric=fmt(c.area_metric_value,{value:'92.9',original:recordedArea});await visible(page.getByText(metric,{exact:true}))
  stage=`${language}-${width}-explicit-zero`;await field(form,c,'baths').fill('0');await field(form,c,'min_area').fill('0')
  const zeroResponse=page.waitForResponse(r=>{const u=new URL(r.url());return u.origin===API&&u.pathname==='/listings'&&u.searchParams.get('page')==='1'&&u.searchParams.get('area_unit')==='sqft'&&u.searchParams.get('min_area')==='0'})
  await form.getByRole('button',{name:c.search,exact:true}).click();assert.equal((await zeroResponse).status(),200)
  await visible(page.getByText(fmt(c.area_value,{value:recordedArea}),{exact:true}).first())
  await visible(result(25));await visible(nav.getByRole('button',{name:c.next,exact:true}));assert.equal(requests.at(-1).page,'1');assert.equal(requests.at(-1).baths,'0');assert.equal(requests.at(-1).min_area,'0');assert.equal(requests.at(-1).max_area,undefined);assert.equal(requests.at(-1).area_unit,'sqft')
  assert.equal(new URL(page.url()).searchParams.has('page'),false);assert.equal(await page.getByText(metric,{exact:true}).count(),0)
  await nav.getByRole('button',{name:c.next,exact:true}).click();await visible(page.getByRole('heading',{name:'Synthetic property 25',exact:true}))
  await visible(page.getByText(fmt(c.area_value,{value:recordedArea}),{exact:true}));assert.equal(requests.at(-1).baths,'0');assert.equal(requests.at(-1).min_area,'0')
  await frame(page);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);assert.equal(await form.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
  const imageName=`${language}-${width}-listing-dimension-filters.png`,bytes=await page.screenshot({path:'/evidence/'+imageName,fullPage:true});screenshots.push({name:imageName,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')})
  stage=`${language}-${width}-invalid-form`;const beforeBad=requests.length;await field(form,c,'min_area').fill('2');await field(form,c,'max_area').fill('1');await form.getByRole('button',{name:c.search,exact:true}).click();await visible(page.getByText(c.invalid_filters,{exact:true}));assert.equal(requests.length,beforeBad)
  await form.getByRole('button',{name:c.clear,exact:true}).click();await visible(result(27));assert.equal(new URL(page.url()).search,'?workspace=realtor');assert.equal(requests.at(-1).usd_to_dop,'59.5');for(const k of ['baths','min_area','max_area','area_unit'])assert.equal(requests.at(-1)[k],undefined)
  stage=`${language}-${width}-invalid-url`;const beforeURL=requests.length;await page.goto(WEB+'/sale-properties?workspace=realtor&baths=0&baths=0',{waitUntil:'domcontentloaded'});await visible(page.getByText(c.invalid_filters,{exact:true}));assert.equal(requests.length,beforeURL);assert.equal(await page.locator('article').count(),0)
  cases.push({language,width,legacy_default_request_preserved:true,eight_decimal_strings_preserved:true,bathroom_and_interior_area_controls:true,metric_exact_endpoint_requested:true,synthetic_fixture_totals:[27,25],filtered_page_two_preserves_query:true,unit_draft_clears_both_bounds_without_fetch:true,applied_result_units_preserved_until_search:true,explicit_baths_and_area_zero_sent:true,unknown_area_labeled:true,invalid_reversed_form_no_fetch:true,duplicate_url_no_fetch:true,clear_restores_old_defaults:true,no_horizontal_overflow:true,requests:requests.slice(),fixture_is_not_real_api_integration_proof:true})
  await context.close();closed++;currentPage=null
 }
 assert.equal(unexpected+pageErrors+refused+malformed,0);assert.equal(contexts,4);assert.equal(closed,4)
 const proof={status:'PASS',contexts,closed,cases,screenshots,unexpected_requests:unexpected,page_errors:pageErrors,fixture_refused:refused,fixture_malformed:malformed,expected_external_blocked:externalBlocked,external_provider_dispatches:0,production_backend_connected:false,real_credentials:false,commit:process.env.GITHUB_SHA}
 await writeFile('/evidence/listing-dimension-filters-proof.json',JSON.stringify(proof,null,2));console.log('LISTING_DIMENSION_FILTERS_BROWSER_RESULT '+JSON.stringify(proof))
}catch(e){const headings=currentPage&&!currentPage.isClosed()?await currentPage.locator('h1,h2,h3,[role="alert"]').allTextContents().catch(()=>[]):[];console.error('LISTING_DIMENSION_FILTERS_BROWSER_FAIL '+JSON.stringify({stage,name:e.name,message:e.message.slice(0,350),url:currentPage?.url(),requests:requests.slice(-6),headings:headings.slice(0,15).map(x=>x.slice(0,180)),page_errors:pageErrorDetails,unexpected,refused,malformed,contexts,closed}));throw e
}finally{if(browser)await browser.close();for(const server of servers)await new Promise(r=>server.close(r))}
