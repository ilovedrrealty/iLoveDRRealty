// Synthetic-only verification of the actual compiled Dashboard lead detail/history.
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import {readFile,writeFile,realpath,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {TextDecoder} from 'node:util'
import {chromium} from '/browser-deps/node_modules/playwright-core/index.mjs'

assert.equal(process.env.GITHUB_ACTIONS,'true')
assert.equal(process.env.GITHUB_REPOSITORY,'ilovedrrealty/iLoveDRRealty')
assert.match(process.env.GITHUB_SHA,/^[a-f0-9]{40}$/)
const WEB='http://127.0.0.1:4175',API='http://127.0.0.1:8918',ROOT='/work/apps/dashboard/dist'
const copies=Object.fromEntries(await Promise.all(['en','es'].map(async language=>[language,JSON.parse(await readFile(`/work/apps/dashboard/src/locale/${language}/admin.json`,'utf8')).contact_history])))
const ID=n=>'10000000-0000-4000-8000-'+String(n).padStart(12,'0'),LEAD=ID(1),ACTOR=ID(9001),OTHER_ACTOR=ID(9002)
const NAME='Synthetic Lead',NOTE='Synthetic incoming WhatsApp reply. Customer asked for a follow-up next week.',OLD_NOTE='Synthetic earlier staff activity'
const lead={id:LEAD,type:'buyer_interest',name:NAME,email:null,phone:null,message:null,property_id:null,property_title:null,
 listing_realtor_id:null,listing_realtor_name:null,listing_owner_id:null,listing_owner_name:null,from_user_id:null,from_user_code:null,
 from_user_name:null,from_user_avatar_url:null,assigned_realtor_id:null,assigned_realtor_name:null,status:'new',
 created_at:'2026-12-01T12:00:00Z',assigned_at:null,contacted_at:null,closed_at:null,ghl_contact_url:null,booking_status:null,
 has_valuation_request:false,tracking_summary:null,viewing_request:null}
const seed=n=>({id:ID(100+n),lead_id:LEAD,request_id:ID(1000+n),actor_id:ACTOR,actor_name:'Synthetic Admin',channel:'email',direction:'outbound',
 action:'user_reported_contact',occurred_at:'2026-12-01T10:00:00Z',outcome:null,note:n===0?OLD_NOTE:`Synthetic page activity ${n}`,
 created_at:'2026-12-01T11:00:00Z'})
let rows,actor,failRead,denyRead,failSaveAfterCommit,reads,posts,saved,created,replays,actorDenials,readDenials,options
let refused=0,malformed=0,unexpected=0,statusMutationAttempts=0,pageErrors=0,externalBlocked=0
function reset(){rows=[seed(0)];actor=ACTOR;failRead=false;denyRead=0;failSaveAfterCommit=true;reads=[];posts=[];saved=new Map();created=0;replays=0;actorDenials=0;readDenials=[];options=0}
function json(res,status,data){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','pragma':'no-cache','vary':'Cookie, Authorization'});res.end(JSON.stringify(data))}
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const historyPath=`/leads/${LEAD}/contact-history`
const rootGET=new Set(['/auth/me','/messaging/unread','/admin/leads','/admin/agents','/admin/leads/tracking-summary'])
function validateIntent(value){
 assert(value&&typeof value==='object'&&!Array.isArray(value))
 assert.deepEqual(Object.keys(value).sort(),['action','channel','direction','expected_actor_id','note','occurred_at','outcome','request_id'])
 assert.match(value.request_id,UUID);assert.match(value.expected_actor_id,UUID)
 assert(['email','whatsapp','call'].includes(value.channel));assert(['inbound','outbound'].includes(value.direction))
 assert(['draft_copied','composer_requested','call_requested','user_reported_contact'].includes(value.action))
 assert.equal(typeof value.occurred_at,'string');assert.match(value.occurred_at,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/)
 assert(Number.isFinite(Date.parse(value.occurred_at))&&Date.parse(value.occurred_at)<=Date.now()+300000)
 if(value.note!==null){assert.equal(typeof value.note,'string');assert(value.note.trim()===value.note&&value.note.length>0&&[...value.note].length<=1000);assert(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(value.note))}
 if(value.action==='user_reported_contact')assert(value.outcome===null||(value.channel==='call'?['connected','voicemail','missed','no_answer','declined']:['replied','no_reply']).includes(value.outcome))
 else{assert.equal(value.direction,'outbound');assert.equal(value.outcome,null);assert(value.channel==='call'?value.action==='call_requested':['draft_copied','composer_requested'].includes(value.action))}
}
async function body(req){
 assert.equal(req.headers['content-type'],'application/json');assert(!req.headers['content-encoding'])
 if(req.headers['content-length'])assert(Number(req.headers['content-length'])<=8192)
 const chunks=[];let size=0
 for await(const chunk of req){size+=chunk.length;assert(size<=8192);chunks.push(chunk)}
 assert(size>0);const raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));const value=JSON.parse(raw);validateIntent(value)
 return {raw,value}
}
async function api(req,res){
 const u=new URL(req.url,API),p=u.pathname
 assert.equal(req.headers.host,'127.0.0.1:8918')
 if(req.headers.origin){assert.equal(req.headers.origin,WEB);res.setHeader('access-control-allow-origin',WEB);res.setHeader('access-control-allow-credentials','true')}
 if(req.method==='OPTIONS'){
  assert.equal(p,historyPath);assert.equal(u.search,'');assert.equal(req.headers.origin,WEB)
  assert.equal(req.headers['access-control-request-method'],'POST')
  assert.equal(String(req.headers['access-control-request-headers']).toLowerCase(),'content-type')
  options++;res.writeHead(204,{'access-control-allow-methods':'POST','access-control-allow-headers':'Content-Type','cache-control':'no-store'});return res.end()
 }
 if(req.method==='GET'&&rootGET.has(p)){
  assert.equal(u.search,'')
  if(p==='/auth/me')return json(res,200,{id:actor,user_code:9001,email:'admin@example.invalid',role:'admin',display_name:'Synthetic Admin',email_verified:true,status:'active'})
  if(p==='/messaging/unread')return json(res,200,{conversations:0,entries:0})
  if(p==='/admin/leads')return json(res,200,[lead])
  if(p==='/admin/agents')return json(res,200,[])
  return json(res,200,{window_days:30,total:1,tracked_submissions:0,internal_tests:0,measurement_granted:0,with_ad_click_id:0,crm_linked:0,crm_errors:0,by_intent:{},note:'Synthetic tracking summary'})
 }
 if(p===historyPath&&req.method==='GET'){
  assert.deepEqual([...u.searchParams.keys()].sort(),['limit','offset']);assert.equal(u.searchParams.get('limit'),'20')
  assert(/^(?:0|20)$/.test(u.searchParams.get('offset')));const offset=Number(u.searchParams.get('offset'));reads.push(offset)
  if(denyRead){const code=denyRead;denyRead=0;readDenials.push(code);return json(res,code,{detail:'synthetic_history_access_lost'})}
  if(failRead){failRead=false;return json(res,503,{detail:'synthetic_history_unavailable'})}
  return json(res,200,{lead_id:LEAD,viewer_id:actor,items:rows.slice(offset,offset+20),total:rows.length,limit:20,offset})
 }
 if(p===historyPath&&req.method==='POST'){
  assert.equal(u.search,'');assert.equal(req.headers.origin,WEB)
  const intent=await body(req);posts.push(intent)
  // Fresh actor binding precedes insert AND replay. Neither fixture actor is a real account.
  if(intent.value.expected_actor_id!==actor){actorDenials++;return json(res,403,{detail:'synthetic_actor_changed'})}
  const key=actor+':'+intent.value.request_id,previous=saved.get(key)
  if(previous){assert.equal(intent.raw,previous.raw);assert.deepEqual(intent.value,previous.intent);replays++;return json(res,200,{event:previous.event,replayed:true})}
  const {expected_actor_id,...eventIntent}=intent.value
  const event={...eventIntent,id:ID(4000+created),lead_id:LEAD,actor_id:expected_actor_id,actor_name:'Synthetic Admin',created_at:new Date().toISOString()}
  created++;rows.unshift(event);saved.set(key,{raw:intent.raw,intent:intent.value,event})
  if(failSaveAfterCommit){failSaveAfterCommit=false;return json(res,503,{detail:'synthetic_committed_response_unavailable'})}
  return json(res,201,{event,replayed:false})
 }
 refused++;if(req.method==='PUT')statusMutationAttempts++;return json(res,405,{detail:'synthetic_unexpected_route_or_method'})
}
const asset=/^\/assets\/[A-Za-z0-9_.-]+\.(?:js|css|woff2|svg|png|webp)$/
const mimes={'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.html':'text/html'}
async function staticFile(req,res){
 const u=new URL(req.url,WEB);assert.equal(req.headers.host,'127.0.0.1:4175');if(req.method!=='GET')return json(res,405,{})
 const p=u.pathname;let file
 if(p==='/'||p==='/leads')file=path.join(ROOT,'index.html')
 else if(asset.test(p))file=path.join(ROOT,p.slice(1))
 else if(p==='/favicon.ico'){res.writeHead(204);return res.end()}
 else{refused++;return json(res,404,{})}
 assert((await realpath(file)).startsWith(ROOT+'/'));assert((await stat(file)).size<15*1024*1024)
 res.writeHead(200,{'content-type':mimes[path.extname(file)],'cache-control':'no-store'});res.end(await readFile(file))
}
const servers=[]
for(const [port,handler] of [[8918,api],[4175,staticFile]]){
 const server=http.createServer((req,res)=>Promise.resolve(handler(req,res)).catch(e=>{malformed++;console.error('FIXTURE_ERROR',e.name,e.message.slice(0,200));if(!res.headersSent)json(res,400,{detail:'synthetic_fixture_contract'});else res.destroy()}))
 await new Promise(r=>server.listen(port,'127.0.0.1',r));servers.push(server)
}
let browser,contexts=0,closed=0,stage='launch',currentPage
const cases=[],screenshots=[],pageErrorDetails=[]
const visible=locator=>locator.waitFor({state:'visible',timeout:15000})
const frame=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
function namedField(section,label,role){return section.getByRole(role,{name:new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'))})}
async function setReported(section,c,note){
 await namedField(section,c.channel,'combobox').selectOption('whatsapp')
 await namedField(section,c.action,'combobox').selectOption('user_reported_contact')
 await namedField(section,c.direction,'combobox').selectOption('inbound')
 await namedField(section,c.outcome_optional,'combobox').selectOption('replied')
 await section.locator('textarea').fill(note)
}
async function hideVisibility(page,state){
 await page.evaluate(value=>{Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>value});document.dispatchEvent(new Event('visibilitychange'))},state)
 await frame(page)
}
async function privatePanelCleared(page,c){
 await page.getByRole('region',{name:c.title,exact:true}).waitFor({state:'detached',timeout:15000})
 assert.equal(await page.getByText(NAME,{exact:true}).filter({visible:true}).count(),1)
 assert.equal(await page.getByText(NOTE,{exact:true}).count(),0)
 assert.equal(await page.getByRole('heading',{name:c.title,exact:true}).count(),0)
}
try{
 browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']})
 for(const language of ['en','es'])for(const width of [390,1280]){
  reset();stage=`${language}-${width}`
  const c=copies[language],context=await browser.newContext({viewport:{width,height:900},locale:language,timezoneId:'America/Santo_Domingo',serviceWorkers:'block'});contexts++
  await context.addInitScript(l=>localStorage.setItem('ildr_lang',l),language)
  await context.route('**/*',route=>{const request=route.request(),u=new URL(request.url()),method=request.method()
   if(u.origin===WEB&&method==='GET'&&['/','/leads','/favicon.ico'].includes(u.pathname)||u.origin===WEB&&method==='GET'&&asset.test(u.pathname))return route.continue()
   if(u.origin===API&&(method==='GET'&&rootGET.has(u.pathname)||u.pathname===historyPath&&['GET','POST','OPTIONS'].includes(method)))return route.continue()
   if(method==='GET'&&((u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client')||u.origin==='https://fonts.googleapis.com')){externalBlocked++;return route.abort('blockedbyclient')}
   if(method==='PUT')statusMutationAttempts++;unexpected++;return route.abort('blockedbyclient')
  })
  const page=await context.newPage();currentPage=page
  page.on('pageerror',e=>{pageErrors++;if(pageErrorDetails.length<4)pageErrorDetails.push({name:e.name,message:e.message.slice(0,200)})})
  page.on('popup',()=>{unexpected++})
  stage=`${language}-${width}-load`;await page.goto(WEB+'/leads?workspace=admin',{waitUntil:'domcontentloaded'})
  await visible(page.getByText(NAME,{exact:true}).filter({visible:true}).first());assert.equal(reads.length,0)
  async function openDetail(){
   await page.getByText(NAME,{exact:true}).filter({visible:true}).first().click()
   const section=page.getByRole('region',{name:c.title,exact:true});await visible(section)
   await visible(section.getByRole('button',{name:c.open,exact:true}));return section
  }
  let section=await openDetail();assert.equal(reads.length,0)
  stage=`${language}-${width}-lazy-history`;await section.getByRole('button',{name:c.open,exact:true}).click()
  await visible(section.getByText(OLD_NOTE,{exact:true}));assert.deepEqual(reads,[0])
  assert.equal(await section.getByRole('navigation',{name:c.pages,exact:true}).count(),0)
  stage=`${language}-${width}-cancel`;await setReported(section,c,'Synthetic canceled draft '+ 'X'.repeat(180));await section.getByRole('button',{name:c.cancel,exact:true}).click()
  await visible(section.getByText(c.canceled,{exact:true}));assert.equal(await section.locator('textarea').inputValue(),'');assert.equal(posts.length,0);assert.equal(created,0)
  stage=`${language}-${width}-manual-inbound-save`;await setReported(section,c,NOTE)
  const local=await page.evaluate(()=>{const d=new Date(Date.now()-86400000);const p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`})
  await section.locator('input[type="datetime-local"]').fill(local)
  const occurred=await page.evaluate(value=>new Date(value).toISOString(),local)
  await section.getByRole('button',{name:c.save,exact:true}).click();await visible(section.getByText(c.uncertain,{exact:true}));await frame(page)
  assert.equal(posts.length,1);assert.equal(created,1);assert.equal(rows.length,2);assert.equal(replays,0)
  assert.deepEqual({...posts[0].value,request_id:'<generated UUID>'},{request_id:'<generated UUID>',expected_actor_id:ACTOR,channel:'whatsapp',action:'user_reported_contact',direction:'inbound',occurred_at:occurred,outcome:'replied',note:NOTE})
  assert.equal(await section.locator('fieldset').evaluate(el=>el.disabled),true);assert.equal(await section.getByRole('button',{name:c.close,exact:true}).isDisabled(),true)
  for(const field of await section.locator('fieldset input,fieldset select,fieldset textarea').all())assert.equal(await field.isDisabled(),true)
  assert.equal(await section.getByRole('button',{name:c.save,exact:true}).count(),0);assert.equal(await section.getByRole('button',{name:c.cancel,exact:true}).count(),0)
  stage=`${language}-${width}-background-return`;const readsBeforeHidden=reads.length
  await hideVisibility(page,'hidden');assert.equal(await section.locator('textarea').count(),0);assert.equal(await section.getByText(OLD_NOTE,{exact:true}).count(),0);assert.equal(await section.getByText(NOTE,{exact:true}).count(),0);assert.equal(posts.length,1)
  await hideVisibility(page,'visible');await visible(section.getByRole('button',{name:c.retry_same,exact:true}));assert.equal(reads.length,readsBeforeHidden+1)
  assert.equal(await section.locator('textarea').inputValue(),NOTE);assert.equal(await section.locator('fieldset').evaluate(el=>el.disabled),true);assert.equal(posts.length,1)
  stage=`${language}-${width}-same-request-replay`;await section.getByRole('button',{name:c.retry_same,exact:true}).click();await visible(section.getByText(c.replayed,{exact:true}));await visible(section.getByText(NOTE,{exact:true}))
  assert.equal(posts.length,2);assert.equal(posts[0].raw,posts[1].raw);assert.equal(created,1);assert.equal(replays,1);assert.equal(rows.length,2)
  assert.equal(new Set(rows.map(row=>row.id)).size,2);assert.equal(saved.size,1);assert.equal(await section.locator('fieldset').evaluate(el=>el.disabled),false)
  const recorded=section.locator('li').filter({hasText:NOTE});assert.equal(await recorded.count(),1)
  await visible(recorded.getByText(c.outcomes.replied,{exact:true}));assert.equal(await recorded.locator('time').count(),2)
  assert.equal(await recorded.locator(`time[datetime="${occurred}"]`).count(),1);assert.notEqual(await recorded.locator('time').nth(0).getAttribute('datetime'),await recorded.locator('time').nth(1).getAttribute('datetime'))
  const persisted=await page.evaluate(([note,request])=>[localStorage,sessionStorage].some(store=>JSON.stringify(Object.entries(store)).includes(note)||JSON.stringify(Object.entries(store)).includes(request)),[NOTE,posts[0].value.request_id]);assert.equal(persisted,false)
  await section.getByRole('heading',{name:c.title,exact:true}).evaluate(el=>{let p=el.parentElement;while(p&&!(getComputedStyle(p).overflowY.match(/auto|scroll/)&&p.scrollHeight>p.clientHeight))p=p.parentElement;if(p)p.scrollTop+=el.getBoundingClientRect().top-p.getBoundingClientRect().top-12})
  await frame(page);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true)
  assert.equal(await section.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
  const imageName=`${language}-${width}-lead-contact-history.png`,bytes=await page.screenshot({path:'/evidence/'+imageName,fullPage:true})
  screenshots.push({name:imageName,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')})
  stage=`${language}-${width}-pagination`;rows=Array.from({length:21},(_,n)=>seed(n));await section.getByRole('button',{name:c.refresh,exact:true}).click();await visible(section.getByText(OLD_NOTE,{exact:true}))
  const nav=section.getByRole('navigation',{name:c.pages,exact:true});await nav.getByRole('button',{name:c.next,exact:true}).click();await visible(section.getByText('Synthetic page activity 20',{exact:true}));assert.equal(reads.at(-1),20)
  assert.equal(await section.locator('ol > li').count(),1);assert.equal(await nav.getByRole('button',{name:c.next,exact:true}).isDisabled(),true)
  await nav.getByRole('button',{name:c.previous,exact:true}).click();await visible(section.getByText(OLD_NOTE,{exact:true}));assert.equal(reads.at(-1),0);assert.equal(await section.locator('ol > li').count(),20)
  stage=`${language}-${width}-read-error`;failRead=true;await section.getByRole('button',{name:c.refresh,exact:true}).click();await visible(section.getByText(c.read_error,{exact:true}));assert.equal(await section.getByText(OLD_NOTE,{exact:true}).count(),0)
  const failedReads=reads.length;await frame(page);assert.equal(reads.length,failedReads);await section.getByRole('button',{name:c.refresh,exact:true}).click();await visible(section.getByText(OLD_NOTE,{exact:true}));assert.equal(reads.length,failedReads+1)
  stage=`${language}-${width}-read-access-loss`
  for(const code of [401,403,404]){
   denyRead=code;await section.getByRole('button',{name:c.refresh,exact:true}).click();await privatePanelCleared(page,c)
   section=await openDetail();const beforeOpen=reads.length;await section.getByRole('button',{name:c.open,exact:true}).click();await visible(section.getByText(OLD_NOTE,{exact:true}));assert.equal(reads.length,beforeOpen+1)
  }
  assert.deepEqual(readDenials,[401,403,404])
  stage=`${language}-${width}-stale-actor-refused`;await setReported(section,c,'Synthetic stale actor draft')
  const beforeActorSave={created,rows:rows.length,posts:posts.length};actor=OTHER_ACTOR
  await section.getByRole('button',{name:c.save,exact:true}).click();await privatePanelCleared(page,c)
  assert.equal(posts.length,beforeActorSave.posts+1);assert.equal(posts.at(-1).value.expected_actor_id,ACTOR);assert.equal(actorDenials,1);assert.equal(created,beforeActorSave.created);assert.equal(rows.length,beforeActorSave.rows)
  assert.equal(posts.length,3);assert(options>0);assert.equal(statusMutationAttempts,0);assert.equal(lead.status,'new')
  cases.push({language,width,lazy_get:true,cancel_no_post:true,manual_inbound_whatsapp_replied_note:true,commit_then_503:true,frozen_fields_and_close:true,
   background_hides_private_content:true,return_requires_fresh_get:true,exact_request_retry_200:true,one_event_for_retried_intent:true,no_private_storage:true,
   occurred_and_saved_dates_distinct:true,pagination_21:true,read_503_manual_refresh:true,read_access_loss_cleared:readDenials.slice(),stale_actor_403_no_insert:true,
   no_horizontal_overflow:true,history_reads:reads.slice(),posts:posts.length,records_created:created,replays,actor_denials:actorDenials,cors_preflights:options})
  await context.close();closed++;currentPage=null
 }
 assert.equal(unexpected+pageErrors+refused+malformed+statusMutationAttempts,0);assert.equal(contexts,4);assert.equal(closed,4)
 const proof={status:'PASS',contexts,closed,cases,screenshots,unexpected_requests:unexpected,page_errors:pageErrors,fixture_refused:refused,fixture_malformed:malformed,
  status_mutation_attempts:statusMutationAttempts,expected_external_blocked:externalBlocked,external_provider_dispatches:0,production_backend_connected:false,real_credentials:false,commit:process.env.GITHUB_SHA}
 await writeFile('/evidence/lead-contact-history-proof.json',JSON.stringify(proof,null,2));console.log('LEAD_CONTACT_HISTORY_BROWSER_RESULT '+JSON.stringify(proof))
}catch(e){
 const headings=currentPage&&!currentPage.isClosed()?await currentPage.locator('h1,h2,h3,h4,[role="alert"]').allTextContents().catch(()=>[]):[]
 console.error('LEAD_CONTACT_HISTORY_BROWSER_FAIL '+JSON.stringify({stage,name:e.name,message:e.message.slice(0,350),headings:headings.slice(0,35).map(s=>s.slice(0,140)),page_errors:pageErrorDetails,unexpected,refused,malformed,contexts,closed}))
 throw e
}finally{if(browser)await browser.close();for(const server of servers)await new Promise(r=>server.close(r))}
