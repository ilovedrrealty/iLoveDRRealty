// Hosted synthetic-only verification of the actual compiled Admin interface.
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import {readFile,writeFile,realpath,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {chromium} from '/browser-deps/node_modules/playwright-core/index.mjs'

assert.equal(process.env.GITHUB_ACTIONS,'true')
assert.equal(process.env.GITHUB_REPOSITORY,'ilovedrrealty/iLoveDRRealty')
const WEB='http://127.0.0.1:4175',API='http://127.0.0.1:8918',ROOT='/work/apps/dashboard/dist'
const copies=Object.fromEntries(await Promise.all(['en','es'].map(async l=>[l,JSON.parse(await readFile(`/work/apps/dashboard/src/locale/${l}/admin.json`,'utf8')).trade_contacts_page])))
const ID=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),CONTACT=ID(1)
const original={name:'Synthetic cooperative',category:'Cooperativas',province:'Distrito Nacional',locality:null,phone:'+18095550101 ext. 548',email:'office@example.invalid',website:'https://example.invalid/',address:'Original recorded office',source_authority:'Synthetic original register',source_url:'https://registry.example.invalid/record',verified_on:'2026-11-17',verification_status:'official_registry',source_details:{original_note:'The original register had no telephone.'}}
const contact={...original,id:CONTACT,source_count:2}
const observation=(n,changes={})=>({...original,id:ID(100+n),source_authority:n===0?'Synthetic current website':n===1?'Synthetic original register':`Synthetic source ${n}`,source_url:n===0?'https://example.invalid/contact':'http://archive.example.invalid/record',verified_on:n===0?'2026-12-13':'2026-11-17',verification_status:n===0?'public_source':'official_registry',phone:n===0?'+18095550101 ext. 548':null,email:n===0?'office@example.invalid':null,created_at:'2026-12-13T04:00:00Z',updated_at:'2026-12-13T04:00:00Z',source_details:{observation:n===0?'Published current cooperative office':'Original dated observation'},...changes})
let rows,failNext,denyNext,reads=[],refused=0,malformed=0,unexpected=0,pageErrors=0,externalBlocked=0
function reset(){rows=[observation(0),observation(1)];failNext=false;denyNext=false;reads=[]}
function json(res,status,data){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','pragma':'no-cache'});res.end(JSON.stringify(data))}
async function api(req,res){
 const u=new URL(req.url,API),p=u.pathname
 if(req.headers.origin){assert.equal(req.headers.origin,WEB);res.setHeader('access-control-allow-origin',WEB);res.setHeader('access-control-allow-credentials','true')}
 if(req.method!=='GET'){refused++;return json(res,405,{detail:'synthetic_read_only'})}
 if(p==='/auth/me')return json(res,200,{id:ID(9001),user_code:9001,email:'admin@example.invalid',role:'admin',display_name:'Synthetic Admin',email_verified:true,status:'active'})
 if(p==='/messaging/unread')return json(res,200,{conversations:0,entries:0})
 if(p==='/admin/trade-contacts/options')return json(res,200,{categories:['Cooperativas'],provinces:['Distrito Nacional'],localities:[],subtypes:[],service_areas:[]})
 if(p==='/admin/trade-contacts/map')return json(res,200,{total:1,mapped_total:0,unmapped_total:1,complete:true,areas:[],catalog:{id:'synthetic-areas',reference_country_code:'DO',source_reference:'synthetic owned fixture',purpose:'approximate_area_references'}})
 if(p==='/admin/trade-contacts')return json(res,200,{total:1,items:[contact]})
 if(p===`/admin/trade-contacts/${CONTACT}/sources`){
  assert.deepEqual([...u.searchParams.keys()].sort(),['limit','offset'])
  assert.equal(u.searchParams.get('limit'),'20');const offset=Number(u.searchParams.get('offset'));assert([0,20].includes(offset));reads.push(offset)
  if(denyNext){denyNext=false;return json(res,403,{detail:'synthetic_access_revoked'})}
  if(failNext){failNext=false;return json(res,503,{detail:'synthetic_temporary_unavailable'})}
  return json(res,200,{contact_id:CONTACT,items:rows.slice(offset,offset+20),total:rows.length,limit:20,offset})
 }
 refused++;return json(res,404,{detail:'synthetic_unexpected_route'})
}
const mimes={'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.html':'text/html'}
async function staticFile(req,res){
 const u=new URL(req.url,WEB);if(req.method!=='GET')return json(res,405,{})
 const p=u.pathname;let file
 if(p==='/'||p==='/trade-contacts')file=path.join(ROOT,'index.html')
 else if(/^\/assets\/[A-Za-z0-9_.-]+\.(?:js|css|woff2|svg|png|webp)$/.test(p))file=path.join(ROOT,p.slice(1))
 else if(p==='/favicon.ico'){res.writeHead(204);return res.end()}
 else{refused++;return json(res,404,{})}
 assert((await realpath(file)).startsWith(ROOT+'/'));assert((await stat(file)).size<15*1024*1024)
 res.writeHead(200,{'content-type':mimes[path.extname(file)],'cache-control':'no-store'});res.end(await readFile(file))
}
const servers=[]
for(const [port,handler] of [[8918,api],[4175,staticFile]]){const server=http.createServer((req,res)=>Promise.resolve(handler(req,res)).catch(e=>{malformed++;console.error('FIXTURE_ERROR',e.name,e.message.slice(0,200));if(!res.headersSent)json(res,400,{detail:'synthetic_fixture_contract'});else res.destroy()}));await new Promise(r=>server.listen(port,'127.0.0.1',r));servers.push(server)}
let browser,contexts=0,closed=0,stage='launch',currentPage
const cases=[],screenshots=[],pageErrorDetails=[]
const visible=locator=>locator.waitFor({state:'visible',timeout:15000})
try{
 browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']})
 for(const language of ['en','es'])for(const width of [390,1280]){
  reset();stage=`${language}-${width}`
  const c=copies[language],context=await browser.newContext({viewport:{width,height:900},locale:language,timezoneId:'America/Santo_Domingo',serviceWorkers:'block'});contexts++
  await context.addInitScript(l=>localStorage.setItem('ildr_lang',l),language)
  await context.route('**/*',route=>{const request=route.request(),u=new URL(request.url()),m=request.method();
   if(u.origin===WEB&&m==='GET'&&(u.pathname==='/'||u.pathname==='/trade-contacts'||u.pathname==='/favicon.ico'||/^\/assets\/[A-Za-z0-9_.-]+\.(?:js|css|woff2|svg|png|webp)$/.test(u.pathname)))return route.continue()
   if(u.origin===API&&m==='GET'&&['/auth/me','/messaging/unread','/admin/trade-contacts','/admin/trade-contacts/map','/admin/trade-contacts/options',`/admin/trade-contacts/${CONTACT}/sources`].includes(u.pathname))return route.continue()
   if(m==='GET'&&((u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client')||u.origin==='https://fonts.googleapis.com')){externalBlocked++;return route.abort('blockedbyclient')}
   unexpected++;return route.abort('blockedbyclient')
  })
  const page=await context.newPage();currentPage=page;page.on('pageerror',e=>{pageErrors++;if(pageErrorDetails.length<4)pageErrorDetails.push({name:e.name,message:e.message.slice(0,200)})})
  stage=`${language}-${width}-load`;await page.goto(WEB+'/trade-contacts?workspace=admin',{waitUntil:'domcontentloaded'})
  await visible(page.getByRole('heading',{name:'Synthetic cooperative',exact:true}));assert.equal(reads.length,0)
  const disclosure=page.locator('summary').filter({hasText:c.source_history.title})
  stage=`${language}-${width}-first-sources`;await disclosure.click();await visible(page.getByRole('heading',{name:'Synthetic current website',exact:true}));assert.deepEqual(reads,[0])
  const current=page.locator('article').filter({has:page.getByRole('heading',{name:'Synthetic current website',exact:true})}).last()
  await visible(current.getByText('+18095550101 ext. 548',{exact:true}));await visible(page.getByRole('heading',{name:'Synthetic original register',exact:true}))
  const checked=current.locator('time[datetime="2026-12-13"]');assert.equal(await checked.textContent(),new Intl.DateTimeFormat(language,{dateStyle:'medium',timeZone:'UTC'}).format(new Date('2026-12-13T00:00:00Z')))
  assert.equal(await page.locator('a[href="http://archive.example.invalid/record"]').count(),0)
  assert.equal(await page.locator('a[href="https://example.invalid/contact"]').getAttribute('rel'),'noopener noreferrer')
  await current.getByRole('heading',{name:'Synthetic current website',exact:true}).scrollIntoViewIfNeeded()
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true)
  const name=`${language}-${width}-sources.png`,bytes=await page.screenshot({path:'/evidence/'+name,fullPage:true});screenshots.push({name,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')})
  await disclosure.click();await page.getByRole('heading',{name:'Synthetic current website',exact:true}).waitFor({state:'detached'});assert.equal(await page.getByRole('heading',{name:'Synthetic current website',exact:true}).count(),0)
  stage=`${language}-${width}-pagination`;rows=Array.from({length:21},(_,n)=>observation(n));await disclosure.click();await visible(page.getByRole('heading',{name:'Synthetic current website',exact:true}))
  const nav=page.getByRole('navigation',{name:c.source_history.pages,exact:true});await nav.getByRole('button',{name:c.next,exact:true}).click();await visible(page.getByRole('heading',{name:'Synthetic source 20',exact:true}))
  assert.equal(reads.at(-1),20);await nav.getByRole('button',{name:c.previous,exact:true}).click();await visible(page.getByRole('heading',{name:'Synthetic current website',exact:true}));assert.equal(reads.at(-1),0)
  stage=`${language}-${width}-retry`;await disclosure.click();failNext=true;await disclosure.click();await visible(page.getByText(c.source_history.error,{exact:true}));assert.equal(await page.getByRole('heading',{name:'Synthetic current website',exact:true}).count(),0)
  await page.getByRole('button',{name:c.retry,exact:true}).click();await visible(page.getByRole('heading',{name:'Synthetic current website',exact:true}))
  stage=`${language}-${width}-access-loss`;await disclosure.click();denyNext=true;await disclosure.click();await visible(page.getByText(c.list_error,{exact:true}));assert.equal(await page.getByRole('heading',{name:'Synthetic cooperative',exact:true}).count(),0);assert.equal(await page.getByRole('heading',{name:'Synthetic current website',exact:true}).count(),0)
  cases.push({language,width,lazy:true,checked_calendar_utc:true,pages:true,retry:true,access_loss_cleared:true,source_reads:reads.slice()})
  await context.close();closed++;currentPage=null
 }
 assert.equal(unexpected+pageErrors+refused+malformed,0)
 assert.equal(contexts,4);assert.equal(closed,4)
 const proof={status:'PASS',contexts,closed,cases,screenshots,unexpected_requests:unexpected,page_errors:pageErrors,fixture_refused:refused,fixture_malformed:malformed,expected_external_blocked:externalBlocked,external_provider_dispatches:0,production_backend_connected:false,real_credentials:false,commit:process.env.GITHUB_SHA}
 await writeFile('/evidence/sources-proof.json',JSON.stringify(proof,null,2));console.log('CONTACT_SOURCES_BROWSER_RESULT '+JSON.stringify(proof))
}catch(e){
 const headings=currentPage&&!currentPage.isClosed()?await currentPage.locator('h1,h2,h3,h4,summary,[role="alert"]').allTextContents().catch(()=>[]):[]
 console.error('CONTACT_SOURCES_BROWSER_FAIL '+JSON.stringify({stage,name:e.name,message:e.message.slice(0,350),headings:headings.slice(0,35).map(s=>s.slice(0,140)),page_errors:pageErrorDetails,unexpected,refused,malformed,contexts,closed}))
 throw e
}finally{if(browser)await browser.close();for(const server of servers)await new Promise(r=>server.close(r))}
