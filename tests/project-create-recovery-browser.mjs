// Compiled Dashboard with synthetic local identities and writes only; no backend or provider.
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import { readFile, writeFile, realpath, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { chromium } from '/browser-deps/node_modules/playwright-core/index.mjs'
assert.equal(process.env.GITHUB_ACTIONS,'true')
assert.equal(process.env.GITHUB_REPOSITORY,'ilovedrrealty/iLoveDRRealty')
assert.match(process.env.GITHUB_SHA ?? '',/^[a-f0-9]{40}$/)
const WEB='http://127.0.0.1:4175', API='http://127.0.0.1:8918', ROOT='/work/apps/dashboard/dist'
const KEY='ildr:project-create:v1', ID=n=>'60000000-0000-4000-8000-'+String(n).padStart(12,'0')
const ACTOR=ID(1), OTHER=ID(2), LISTING=ID(3), PROJECT=ID(4)
const copies={}
for(const lang of ['en','es'])copies[lang]=JSON.parse(await readFile(`/work/apps/dashboard/src/locale/${lang}/property_network.json`,'utf8'))
const asset=/^\/assets\/[A-Za-z0-9_.-]+\.(js|css|png|svg|webp|woff2)$/
const project={id:PROJECT,listing_id:LISTING,listing_title:'Synthetic managed listing',property_id:null,property_title:null,
 title:'Synthetic listing project',summary:'Synthetic private project summary',property_class:'house_villa',service_category_ids:['air_conditioning'],
 status:'open',version:1,my_role:'owner',can_manage:true,can_assign:true,can_update:true,progress:{total:0,completed:0,percent:null},
 created_at:'2026-12-15T12:00:00Z',updated_at:'2026-12-15T12:00:00Z'}
const page=items=>({items,total:items.length,page:1,page_size:30})
let actor,mode,attempts,committed,original,reads,lookups,refused=0,malformed=0,unavailableResponses=0
function reset(next='committed'){actor=ACTOR;mode=next;attempts=[];committed=null;original=null;reads=[];lookups=[]}
function json(res,status,data){if(res.destroyed)return;res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data))}
async function body(req){let data='',size=0;for await(const chunk of req){size+=chunk.length;assert(size<16000);data+=chunk}return JSON.parse(data)}
async function api(req,res){
 const u=new URL(req.url,API),p=u.pathname,m=req.method
 assert.equal(req.headers.host,'127.0.0.1:8918');assert.equal(req.headers.authorization,undefined)
 if(req.headers.origin){assert.equal(req.headers.origin,WEB);res.setHeader('access-control-allow-origin',WEB);res.setHeader('access-control-allow-credentials','true')}
 if(m==='OPTIONS'&&p==='/property-network/projects'){res.setHeader('access-control-allow-methods','GET,POST');res.setHeader('access-control-allow-headers','content-type');res.writeHead(204);return res.end()}
 if(m==='GET'){
  assert(reads.length<500);reads.push(p)
  if(p==='/auth/me')return json(res,200,{id:actor,user_code:actor===ACTOR?9001:9002,email:'synthetic@example.invalid',role:'owner',display_name:'Synthetic Owner',email_verified:true,status:'active'})
  if(p==='/messaging/unread')return json(res,200,{conversations:0,entries:0})
  if(p==='/professionals/options')return json(res,200,{categories:[{id:'air_conditioning',label:{en:'Air conditioning',es:'Aire acondicionado'}}],areas:[],languages:[],property_classes:[{id:'house_villa',label:{en:'House or villa',es:'Casa o villa'}}],provider_kinds:[],work_scopes:[]})
  if(p==='/property-network/properties')return json(res,200,page(actor===ACTOR?[{id:LISTING,title:'Synthetic managed listing',location:'Synthetic area',type:'villa'}]:[]))
  if(p==='/property-network/projects')return json(res,200,page(committed&&actor===ACTOR?[project]:[]))
  if(p.startsWith('/property-network/projects/submissions/')){
   const key=p.split('/').at(-1);assert.equal(key,original?.submission_id);lookups.push(key)
   return json(res,actor===ACTOR&&committed?200:404,actor===ACTOR&&committed?project:{detail:'not found'})
  }
  if(p===`/property-network/projects/${PROJECT}`){assert(committed&&actor===ACTOR);return json(res,200,project)}
  if(p===`/property-network/projects/${PROJECT}/updates`){assert(committed&&actor===ACTOR);return json(res,200,page([]))}
  if(p===`/property-network/projects/${PROJECT}/due-work-reminders`){assert(committed&&actor===ACTOR);return json(res,200,{project_id:PROJECT,as_of:'2026-12-15',time_zone:'America/Santo_Domingo',preference:{milestones_enabled:false,visits_enabled:false,lead_days:7,version:0},...page([])})}
 }
 if(m==='POST'&&p==='/property-network/projects'){
  assert.equal(actor,ACTOR);const value=await body(req)
  assert.deepEqual(Object.keys(value).sort(),['listing_id','property_class','service_category_ids','submission_id','summary','title'])
  assert.equal(value.listing_id,LISTING);assert.equal(value.property_class,'house_villa');assert.deepEqual(value.service_category_ids,['air_conditioning'])
  assert.match(value.submission_id,/^[a-f0-9-]{36}$/);assert.equal(value.title,project.title);assert.equal(value.summary,project.summary)
  if(original)assert.deepEqual(value,original);else original=value
  attempts.push(value)
  if(attempts.length===1){
   if(mode!=='absent')committed=value
   // A complete503 leaves the project result unknown to the client without a
   // preheaders socket reset that Chromium may transparently replay on the wire.
   unavailableResponses++;res.writeHead(503,{'cache-control':'no-store','content-length':'0'});return res.end()
  }
  assert.equal(mode,'absent');assert.equal(attempts.length,2);assert.equal(committed,null);committed=value;return json(res,201,project)
 }
 refused++;return json(res,404,{detail:'unexpected_synthetic_route'})
}
async function staticFile(req,res){
 const u=new URL(req.url,WEB),p=u.pathname;assert.equal(req.method,'GET');assert.equal(req.headers.host,'127.0.0.1:4175')
 if(p==='/favicon.ico'){res.writeHead(204);return res.end()}
 let target
 if(p==='/'||p==='/property-network')target=path.join(ROOT,'index.html')
 else if(asset.test(p)&&!u.search)target=path.join(ROOT,p.slice(1))
 else{refused++;res.writeHead(404);return res.end()}
 const file=await realpath(target);assert(file.startsWith(ROOT+'/'));assert((await stat(file)).size<20*1024*1024)
 const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'}[path.extname(file)]
 res.writeHead(200,{'content-type':mime,'cache-control':'no-store'});res.end(await readFile(file))
}
reset();const servers=[]
for(const [port,handler] of [[8918,api],[4175,staticFile]]){const server=http.createServer((req,res)=>Promise.resolve(handler(req,res)).catch(error=>{malformed++;console.error('RECOVERY_FIXTURE_ERROR',String(error.message).slice(0,160));if(!res.headersSent)json(res,400,{detail:'fixture_contract'});else res.destroy()}));await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));servers.push(server)}
let browser,activePage,contexts=0,closed=0,unexpected=0,pageErrors=0,externalBlocked=0,stage='launch'
const cases=[],screenshots=[]
const button=(p,name)=>p.getByRole('button',{name,exact:true})
const visible=l=>l.waitFor({state:'visible',timeout:15000})
async function waitFor(fn,label){const end=Date.now()+15000;while(Date.now()<end){if(await fn())return;await new Promise(resolve=>setTimeout(resolve,25))}throw Error(label)}
async function stored(p){return p.evaluate(key=>JSON.parse(sessionStorage.getItem(key)),KEY)}
async function capture(p,language,width,view){
 await p.evaluate(()=>document.fonts.ready)
 const geometry=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}))
 assert(geometry.width===width&&geometry.scroll<=width+1&&geometry.height<=16000,'responsive_recovery_geometry')
 const name=`${language}-${width}-${view}.png`,png=await p.screenshot({fullPage:true,animations:'disabled'})
 assert(png.length>10000&&png.length<5*1024*1024);await writeFile('/evidence/'+name,png,{flag:'wx',mode:0o600})
 screenshots.push({name,width,height:png.readUInt32BE(20),bytes:png.length,sha256:createHash('sha256').update(png).digest('hex')})
}
async function submit(p,c){
 await p.goto(WEB+'/property-network?tab=projects',{waitUntil:'domcontentloaded'})
 await visible(button(p,c.create_project));await button(p,c.create_project).click()
 await p.locator('form').getByRole('combobox',{name:c.property,exact:true}).selectOption(LISTING)
 await p.getByLabel(c.title,{exact:true}).fill(project.title);await p.getByLabel(c.summary,{exact:true}).fill(project.summary)
 await p.locator('form').getByRole('combobox',{name:c.property_class,exact:true}).selectOption('house_villa')
 await p.getByRole('checkbox',{name:c===copies.en?'Air conditioning':'Aire acondicionado',exact:true}).check()
 await button(p,c.create_project).click();await visible(p.getByText(c.registry.uncertain_project,{exact:true}))
 // Claiming the recovery reference renders its notice before the identity
 // preflight/POST settles. Exercise an actual lost outcome before reload.
 await waitFor(async()=>attempts.length===1&&await button(p,c.registry.check_result).isEnabled(),'first_unknown_request_did_not_settle')
 assert.equal(attempts.length,1)
}
try{
 browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']})
 for(const language of ['en','es'])for(const width of [390,1280]){
  reset();stage=`${language}-${width}-load`
  const context=await browser.newContext({viewport:{width,height:900},locale:language,serviceWorkers:'block'});contexts++
  await context.addInitScript(language=>{localStorage.setItem('ildr_lang',language);Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true})},language)
  await context.route('**/*',route=>{
   const r=route.request(),u=new URL(r.url()),m=r.method()
   if(u.origin===WEB&&m==='GET'&&(['/','/property-network','/favicon.ico'].includes(u.pathname)||asset.test(u.pathname)))return route.continue()
   if(u.origin===API&&((m==='GET'&&['/auth/me','/messaging/unread','/professionals/options'].includes(u.pathname))
    ||m==='GET'&&u.pathname.startsWith('/property-network/')||['POST','OPTIONS'].includes(m)&&u.pathname==='/property-network/projects'))return route.continue()
   if(m==='GET'&&((u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client')||u.origin==='https://fonts.googleapis.com')){externalBlocked++;return route.abort('blockedbyclient')}
   unexpected++;console.error('UNEXPECTED_RECOVERY_REQUEST',m,u.origin+u.pathname);return route.abort('blockedbyclient')
  })
  const p=await context.newPage(),c=copies[language];activePage=p
  p.on('dialog',d=>d.accept());p.on('pageerror',e=>{pageErrors++;console.error('RECOVERY_PAGE_ERROR',String(e.message).slice(0,160))})
  stage=`${language}-${width}-committed-result-unavailable`;await submit(p,c)
  const committedBody=JSON.parse(JSON.stringify(original));assert.deepEqual((await stored(p)).records[0].body,committedBody)
  stage=`${language}-${width}-reload-found`;await p.reload({waitUntil:'domcontentloaded'})
  await visible(button(p,c.registry.check_result));assert.equal(await p.getByLabel(c.title,{exact:true}).inputValue(),project.title);assert.equal(attempts.length,1)
  await capture(p,language,width,'retained')
  await button(p,c.registry.check_result).click();await waitFor(()=>new URL(p.url()).searchParams.get('project')===PROJECT,'found_did_not_open_original')
  assert.equal(attempts.length,1);assert.equal((await stored(p)).records.length,0)
  await p.waitForLoadState('networkidle',{timeout:15000})
  reset('absent');stage=`${language}-${width}-reload-not-yet-found`;await submit(p,c);const absentBody=JSON.parse(JSON.stringify(original))
  await p.reload({waitUntil:'domcontentloaded'});await visible(button(p,c.registry.check_result));assert.equal(attempts.length,1)
  await button(p,c.registry.check_result).click();await visible(p.getByText(c.registry.not_found_project,{exact:true}));assert.equal(attempts.length,1)
  await button(p,c.registry.retry_same_project).click();await waitFor(()=>new URL(p.url()).searchParams.get('project')===PROJECT,'explicit_retry_did_not_open_original')
  assert.equal(attempts.length,2);assert.deepEqual(attempts[1],absentBody);assert.equal((await stored(p)).records.length,0)
  await p.waitForLoadState('networkidle',{timeout:15000})
  reset();stage=`${language}-${width}-actor-change`;await submit(p,c);const actorReference=original.submission_id
  actor=OTHER;await p.reload({waitUntil:'domcontentloaded'});await visible(button(p,c.create_project));await button(p,c.create_project).click()
  assert.equal(await p.getByLabel(c.title,{exact:true}).inputValue(),'');assert.equal(await p.getByLabel(c.summary,{exact:true}).inputValue(),'')
  assert.equal((await stored(p)).records[0].body,null);assert.equal(attempts.length,1)
  actor=ACTOR;await p.reload({waitUntil:'domcontentloaded'});await visible(p.getByText(c.project_recovery.reference_only,{exact:true}))
  assert.equal(await button(p,c.registry.retry_same_project).count(),0);assert.equal((await stored(p)).records[0].submission_id,actorReference)
  await capture(p,language,width,'reference-only')
  await button(p,c.registry.check_result).click();await waitFor(()=>new URL(p.url()).searchParams.get('project')===PROJECT,'opaque_reference_did_not_open_original')
  assert.equal(attempts.length,1);assert.equal((await stored(p)).records.length,0)
  stage=`${language}-${width}-corrupt-storage`;await p.evaluate(key=>sessionStorage.setItem(key,'{corrupt'),KEY);await p.goto(WEB+'/property-network?tab=projects',{waitUntil:'domcontentloaded'})
  await visible(p.getByText(c.project_recovery.storage_unavailable,{exact:true}));assert.equal(attempts.length,1)
  assert.equal(await p.getByLabel(c.title,{exact:true}).count(),0)
  cases.push({language,width,committed_reload_GET_only:true,absent_reload_explicit_identical_retry:true,actor_change_retires_private_text:true,opaque_reference_resolves_without_resend:true,corrupt_storage_blocks_new_save:true,no_horizontal_overflow:true})
  await context.close();closed++
 }
 const proof={status:'PASS',source:process.env.GITHUB_SHA,contexts,closed,cases,screenshots,unexpected_requests:unexpected,page_errors:pageErrors,fixture_refused:refused,fixture_malformed:malformed,external_blocked:externalBlocked,compiled_dashboard:true,production_backend_connected:false,real_credentials:false,external_provider_dispatches:0,
  unknown_result_fault:'CompleteHTTP503 with empty body: committed mode writes before response; absent mode does not commit. This is not literal dropped-socket proof.',unknown_result_responses:unavailableResponses}
 assert.equal(contexts,4);assert.equal(closed,4);assert.equal(screenshots.length,8);assert.equal(unexpected+pageErrors+refused+malformed,0)
 assert.equal(unavailableResponses,12)
 await writeFile('/evidence/project-create-recovery-proof.json',JSON.stringify(proof,null,2)+'\n',{flag:'wx',mode:0o600})
 console.log('PROJECT_CREATE_RECOVERY_BROWSER_PASS contexts=4 compiled=true reload=found,absent actor_retirement=true synthetic_png=8 providers=0')
}catch(error){
 console.error('PROJECT_CREATE_RECOVERY_BROWSER_FAILED',stage,String(error.message).slice(0,300))
 // This process serves only isolated synthetic fixtures. Keep failure evidence
 // bounded and limited to the visible form shape; never inspect real accounts.
 if(activePage&&!activePage.isClosed())try{
  const diagnostic=await activePage.evaluate(()=>({path:location.pathname+location.search,forms:document.forms.length,
   selects:[...document.querySelectorAll('form select')].slice(0,8).map(select=>({labels:[...select.labels].map(label=>label.textContent.slice(0,280)),value:select.value,disabled:select.disabled})),
   alerts:[...document.querySelectorAll('[role="alert"]')].slice(0,4).map(node=>node.textContent.slice(0,280))}))
  console.error('PROJECT_CREATE_RECOVERY_SYNTHETIC_FORM',JSON.stringify(diagnostic))
 }catch{console.error('PROJECT_CREATE_RECOVERY_SYNTHETIC_FORM','unavailable')}
 throw error
}
finally{await browser?.close();for(const server of servers)await new Promise(resolve=>server.close(resolve))}
