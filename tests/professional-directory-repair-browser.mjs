// Actual compiled Dashboard; synthetic loopback responses only. No production directory or writes.
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import {readFile,writeFile,realpath,stat} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {chromium} from '/browser-deps/node_modules/playwright-core/index.mjs'

assert.equal(process.env.GITHUB_ACTIONS,'true')
assert.equal(process.env.GITHUB_REPOSITORY,'ilovedrrealty/iLoveDRRealty')
assert.match(process.env.GITHUB_SHA,/^[a-f0-9]{40}$/)
const WEB='http://127.0.0.1:4175',API='http://127.0.0.1:8918',ROOT='/work/apps/dashboard/dist'
const copies=Object.fromEntries(await Promise.all(['en','es'].map(async l=>[l,JSON.parse(await readFile(`/work/apps/dashboard/src/locale/${l}/professionals.json`,'utf8'))])))
const learningCopies=Object.fromEntries(await Promise.all(['en','es'].map(async l=>[l,JSON.parse(await readFile(`/work/apps/dashboard/src/locale/${l}/learning.json`,'utf8'))])))
const learningCatalog=JSON.parse(await readFile('/work/apps/dashboard/src/data/learningCatalog.json','utf8'))
const ID=n=>'40000000-0000-4000-8000-'+String(n).padStart(12,'0')
const option=(id,en,es=en)=>({id,label:{en,es}})
const options={categories:[option('plumbing','Plumbing','Plomería')],areas:[option('sosua','Sosúa'),option('cabarete','Cabarete'),option('nationwide','Nationwide','Nacional')],languages:[option('en','English','Inglés'),option('es','Spanish','Español')],provider_kinds:[],property_classes:[],work_scopes:[]}
const profile=(n,service_area_ids=n===25?['nationwide']:n===2?['cabarete']:n===1?['sosua','cabarete']:['sosua'])=>({id:ID(n),business_name:`Synthetic Professional ${String(n).padStart(2,'0')}`,contact_name:'',category_ids:['plumbing'],custom_services:[],service_area_ids,descriptions:{en:'Synthetic approved public service profile.',es:'Perfil público sintético de servicios aprobado.'},languages:['en','es'],public_phone:'+18095550101',public_email:`synthetic${n}@example.invalid`,public_whatsapp:'',website_url:'',photo_url:'',approved_at:'2026-12-13T10:00:00Z'})
const profiles=Array.from({length:25},(_,i)=>profile(i+1))
const refs={sosua:{area_key:'DO:sosua',label:'Sosúa',latitude:19.7517,longitude:-70.5172},cabarete:{area_key:'DO:cabarete',label:'Cabarete',latitude:19.7507,longitude:-70.4102}}
const catalog={id:'synthetic-existing-areas',reference_country_code:'DO',source_reference:'Synthetic existing area catalog',purpose:'approximate_area_references'}
function summary(pool,purpose='service_area',selected=''){
 const counts=new Map();let mapped=0
 for(const row of pool){const keys=[...new Set(row.service_area_ids)].filter(k=>refs[k]&&(!selected||refs[k].area_key===selected));if(keys.length)mapped++;for(const key of keys)counts.set(key,(counts.get(key)||0)+1)}
 return {total:pool.length,mapped_total:mapped,unmapped_total:pool.length-mapped,complete:true,catalog,areas:[...counts].map(([key,record_count])=>({...refs[key],reference_country_code:'DO',precision:'area_reference',purpose,source_kind:'existing_area_catalog',source_reference:'Synthetic existing area catalog',area_kind:'popular_locality',record_count}))}
}
const contact={id:ID(8001),name:'Synthetic Admin cooperative',category:'Cooperativas',province:'Puerto Plata',locality:'Sosúa',phone:'+18095550101',email:'admin-contact@example.invalid',website:null,address:'Synthetic published office',source_authority:'Synthetic own website',source_url:'https://example.invalid/contact',verified_on:'2026-12-13',verification_status:'public_source',source_details:{fixture:'Synthetic evidence only'},source_count:1}
let mode='healthy',actor='buyer',reads=[],unexpected=0,refused=0,malformed=0,pageErrors=0,externalBlocked=0,delayedCompleted=0
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const fmt=(text,values)=>text.replace(/\{\{(\w+)\}\}/g,(_,key)=>String(values[key]))
function json(res,status,data){if(res.destroyed)return;res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','pragma':'no-cache'});res.end(JSON.stringify(data))}
function poolFor(search){
 if(mode==='empty'||search.get('q')==='none')return []
 if(search.get('q')==='stale-new')return [{...profile(700),business_name:'Synthetic newest result'}]
 if(search.get('q')==='stale-old')return [{...profile(701),business_name:'Synthetic obsolete result'}]
 let pool=profiles
 const mapArea=search.get('map_area')
 if(mapArea)pool=pool.filter(p=>p.service_area_ids.some(k=>refs[k]?.area_key===mapArea))
 const status=search.get('location_status')
 if(status==='mapped')pool=pool.filter(p=>p.service_area_ids.some(k=>refs[k]))
 if(status==='unmapped')pool=pool.filter(p=>!p.service_area_ids.some(k=>refs[k]))
 return pool
}
function validateFilters(u,map){
 const allowed=new Set(['q','category','area','language','provider_kind','property_class','work_scope','map_area','location_status',...(map?[]:['limit','offset'])])
 assert([...u.searchParams.keys()].every(k=>allowed.has(k)))
 for(const key of ['q','language','map_area','location_status','limit','offset'])assert(u.searchParams.getAll(key).length<=1)
 for(const key of ['category','area','provider_kind','property_class','work_scope'])assert(u.searchParams.getAll(key).length<=20)
 assert((u.searchParams.get('q')||'').length<=100)
 assert(['','DO:sosua','DO:cabarete'].includes(u.searchParams.get('map_area')||''))
 assert(['','mapped','unmapped'].includes(u.searchParams.get('location_status')||''))
 if(!map){assert.equal(u.searchParams.get('limit'),'24');assert(['0','24'].includes(u.searchParams.get('offset')))}
}
async function api(req,res){
 const u=new URL(req.url,API),p=u.pathname;assert.equal(req.headers.host,'127.0.0.1:8918')
 if(req.headers.origin){assert.equal(req.headers.origin,WEB);res.setHeader('access-control-allow-origin',WEB);res.setHeader('access-control-allow-credentials','true')}
 if(req.method!=='GET'){refused++;return json(res,405,{detail:'synthetic_read_only'})}
 reads.push({path:p,params:[...u.searchParams],mode})
 if(p==='/auth/me'){assert.equal(u.search,'');return json(res,200,{id:ID(9001),user_code:9001,email:actor+'@example.invalid',role:actor,display_name:'Synthetic '+actor,email_verified:true,status:'active'})}
 if(p==='/messaging/unread'){assert.equal(u.search,'');return json(res,200,{conversations:0,entries:0})}
 if(p==='/learning/progress'){assert.equal(u.search,'');return json(res,200,{version:0,curriculum_version:learningCatalog.version,selected_track:'professional',lessons:{},updated_at:null})}
 if(p==='/admin/editorial'){assert.equal(actor,'admin');assert.deepEqual([...u.searchParams.keys()].sort(),['page','page_size']);assert.equal(u.searchParams.get('page'),'1');assert.equal(u.searchParams.get('page_size'),'20');return json(res,200,{items:[]})}
 if(p==='/professionals/options'){
  assert.equal(u.search,'')
  if(mode==='options503')return json(res,503,{detail:'synthetic_options_temporarily_unavailable'})
  if(mode==='options403')return json(res,403,{detail:'synthetic_access_revoked'})
  return json(res,200,options)
 }
 if(p==='/professionals'||p==='/professionals/map'){
  const map=p.endsWith('/map');validateFilters(u,map)
  const pool=poolFor(u.searchParams),snapshotMode=mode
  if(u.searchParams.get('q')==='stale-old'){await sleep(1400);delayedCompleted++}
  if(!map){
   if(snapshotMode==='list503')return json(res,503,{detail:'synthetic_list_temporarily_unavailable'})
   if(snapshotMode==='list401')return json(res,401,{detail:'synthetic_session_expired'})
   const offset=Number(u.searchParams.get('offset'));return json(res,200,{items:pool.slice(offset,offset+24),total:pool.length,limit:24,offset})
  }
  if(snapshotMode==='map503')return json(res,503,{detail:'synthetic_map_temporarily_unavailable'})
  if(snapshotMode==='map403')return json(res,403,{detail:'synthetic_access_revoked'})
  const data=summary(pool,'service_area',u.searchParams.get('map_area')||'')
  if(snapshotMode==='mapmalformed')return json(res,200,{...data,records:[{name:'Synthetic forbidden aggregate detail'}]})
  if(snapshotMode==='mapmismatch'){data.total++;data.unmapped_total++}
  return json(res,200,data)
 }
 if(/^\/professionals\/[0-9a-f-]{36}$/.test(p)){
  assert.equal(u.search,'')
  if(mode==='detail403')return json(res,403,{detail:'synthetic_access_revoked'})
  if(mode==='detail404')return json(res,404,{detail:'synthetic_profile_unavailable'})
  const found=profiles.find(row=>row.id===p.split('/').at(-1));assert(found);return json(res,200,found)
 }
 if(p.startsWith('/admin/trade-contacts')){
  assert.equal(actor,'admin')
  if(p==='/admin/trade-contacts/options'){assert.equal(u.search,'');return json(res,200,{categories:['Cooperativas'],provinces:['Puerto Plata'],localities:['Sosúa'],subtypes:[],service_areas:[]})}
  if(p==='/admin/trade-contacts/map')return json(res,200,summary([{service_area_ids:['sosua']}],'record_area',u.searchParams.get('map_area')||''))
  if(p==='/admin/trade-contacts')return json(res,200,{total:1,items:[contact]})
 }
 refused++;return json(res,405,{detail:'synthetic_unexpected_route'})
}
const asset=/^\/assets\/[A-Za-z0-9_.-]+\.(?:js|css|woff2|svg|png|webp)$/
const mimes={'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.html':'text/html'}
async function staticFile(req,res){
 const u=new URL(req.url,WEB);assert.equal(req.headers.host,'127.0.0.1:4175');assert.equal(req.method,'GET');let file
 if(['/','/professional-directory','/trade-contacts','/resources','/editorial'].includes(u.pathname))file=path.join(ROOT,'index.html')
 else if(asset.test(u.pathname))file=path.join(ROOT,u.pathname.slice(1))
 else if(u.pathname==='/favicon.ico'){res.writeHead(204);return res.end()}
 else{refused++;return json(res,404,{})}
 assert((await realpath(file)).startsWith(ROOT+'/'));assert((await stat(file)).size<15*1024*1024)
 res.writeHead(200,{'content-type':mimes[path.extname(file)],'cache-control':'no-store'});res.end(await readFile(file))
}
const servers=[]
for(const [port,handler] of [[8918,api],[4175,staticFile]]){const server=http.createServer((req,res)=>Promise.resolve(handler(req,res)).catch(e=>{malformed++;console.error('FIXTURE_ERROR',e.name,e.message.slice(0,180));if(!res.headersSent)json(res,400,{detail:'synthetic_fixture_contract'});else res.destroy()}));await new Promise(r=>server.listen(port,'127.0.0.1',r));servers.push(server)}
let browser,contexts=0,closed=0,currentPage,stage='launch';const cases=[],screenshots=[],pageErrorDetails=[],learningDefaults=[];let publishedReadingLinks=false
const visible=locator=>locator.waitFor({state:'visible',timeout:15000})
const hidden=locator=>locator.waitFor({state:'hidden',timeout:15000})
const cards=page=>page.getByTestId('professional-directory-card')
const readCount=()=>reads.filter(r=>r.path.startsWith('/professionals')).length
const view=canvas=>canvas.locator('svg').getAttribute('viewBox')
async function moved(page,before){await page.waitForFunction(previous=>document.querySelector('[data-testid="directory-map-canvas"] svg')?.getAttribute('viewBox')!==previous,before,{timeout:10000})}
async function fresh(page,nextMode='healthy',query=''){
 mode=nextMode;actor='buyer';reads=[]
 await page.goto(WEB+'/professional-directory?workspace=buyer'+(query?'&'+query:''),{waitUntil:'domcontentloaded'})
 await visible(page.getByRole('heading',{level:1,name:copies[await page.evaluate(()=>localStorage.getItem('ildr_lang'))].directory_search.title,exact:true}))
}
async function checkCards(page,count=24){await page.waitForFunction(n=>document.querySelectorAll('[data-testid="professional-directory-card"]').length===n,count,{timeout:15000})}
async function checkMap(page){await visible(page.getByTestId('directory-map-canvas'));await hidden(page.getByTestId('directory-map-error'))}
async function mapGestures(page,context,c,width){
 const canvas=page.getByTestId('directory-map-canvas');await visible(canvas)
 let before=await view(canvas),readsBefore=readCount()
 await page.getByRole('button',{name:c.directory_map.zoom_in,exact:true}).click();await moved(page,before)
 const zoomed=(await view(canvas)).split(/\s+/).map(Number),initial=before.split(/\s+/).map(Number)
 assert(zoomed[2]<initial[2]&&zoomed[3]<initial[3])
 before=await view(canvas);await canvas.focus();await canvas.press('ArrowRight');await moved(page,before)
 before=await view(canvas);await canvas.press('+');await moved(page,before)
 await canvas.press('Home');await page.getByRole('button',{name:c.directory_map.reset_view,exact:true}).click()
 await canvas.scrollIntoViewIfNeeded();const box=await canvas.boundingBox();assert(box&&box.width>100&&box.height>80)
 before=await view(canvas)
 await page.mouse.move(box.x+box.width*.2,box.y+box.height*.75);await page.mouse.down();await page.mouse.move(box.x+box.width*.2+45,box.y+box.height*.75+20,{steps:5});await page.mouse.up();await moved(page,before)
 if(width===1280){
  before=await view(canvas);await canvas.dblclick({position:{x:box.width*.2,y:box.height*.75}});await moved(page,before)
  before=await view(canvas);await page.mouse.move(box.x+box.width*.2,box.y+box.height*.75);await page.keyboard.down('Control');try{await page.mouse.wheel(0,-60)}finally{await page.keyboard.up('Control')}await moved(page,before)
 }
 if(width===390){
  await page.getByRole('button',{name:c.directory_map.fit_results,exact:true}).click();await canvas.scrollIntoViewIfNeeded()
  const a=await page.locator('[data-testid="directory-map-marker"][data-area-key="DO:sosua"]').boundingBox(),b=await page.locator('[data-testid="directory-map-marker"][data-area-key="DO:cabarete"]').boundingBox();assert(a&&b)
  const ax=a.x+a.width/2,ay=a.y+a.height/2,bx=b.x+b.width/2,by=b.y+b.height/2,cx=(ax+bx)/2,cy=(ay+by)/2
  const session=await context.newCDPSession(page)
  const point=(id,x,y)=>({id,x,y,radiusX:3,radiusY:3,force:1})
  before=await view(canvas)
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point(1,ax,ay),point(2,bx,by)]})
  await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point(1,cx+(ax-cx)*1.4,cy+(ay-cy)*1.4),point(2,cx+(bx-cx)*1.4,cy+(by-cy)*1.4)]})
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await moved(page,before);await session.detach()
 }
 assert.equal(readCount(),readsBefore)
 assert.equal(new URL(page.url()).searchParams.has('map_area'),false)
 await page.getByRole('button',{name:c.directory_map.reset_view,exact:true}).click()
 await page.getByRole('button',{name:c.directory_map.fit_results,exact:true}).click()
 assert((await view(canvas)).split(/\s+/).map(Number).every(Number.isFinite))
 await page.getByRole('button',{name:c.directory_map.reset_view,exact:true}).click()
 return {zoom:true,keyboard_pan:true,keyboard_zoom:true,pointer_drag:true,double_click:width===1280,ctrl_wheel:width===1280,native_touch_pinch_from_markers:width===390,viewport_only_no_API_refilter:true,fit_reset:true}
}
try{
 browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']})
 for(const language of ['en','es'])for(const width of [390,1280]){
  const c=copies[language],context=await browser.newContext({viewport:{width,height:900},hasTouch:width===390,locale:language,timezoneId:'America/Santo_Domingo',serviceWorkers:'block'});contexts++
  await context.addInitScript(l=>{localStorage.setItem('ildr_lang',l);Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true})},language)
  await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url())
   if(r.method()==='GET'&&u.origin===WEB&&(['/','/professional-directory','/trade-contacts','/resources','/editorial','/favicon.ico'].includes(u.pathname)||asset.test(u.pathname)))return route.continue()
   if(r.method()==='GET'&&u.origin===API&&(['/auth/me','/messaging/unread','/professionals/options','/professionals','/professionals/map','/learning/progress','/admin/editorial'].includes(u.pathname)||/^\/professionals\/[0-9a-f-]{36}$/.test(u.pathname)||['/admin/trade-contacts','/admin/trade-contacts/options','/admin/trade-contacts/map'].includes(u.pathname)))return route.continue()
   if(r.method()==='GET'&&((u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client')||u.origin==='https://fonts.googleapis.com')){externalBlocked++;return route.abort('blockedbyclient')}
   unexpected++;return route.abort('blockedbyclient')
  })
  const page=await context.newPage();currentPage=page;page.on('pageerror',e=>{pageErrors++;if(pageErrorDetails.length<4)pageErrorDetails.push({name:e.name,message:e.message.slice(0,180)})});page.on('popup',()=>{unexpected++})
  stage=`${language}-${width}-healthy`;await fresh(page);await checkCards(page);await checkMap(page)
  assert.equal(await page.getByTestId('directory-map-marker').count(),2)
  const gestureProof=await mapGestures(page,context,c,width)
  stage=`${language}-${width}-area-filter`
  await page.getByRole('button',{name:c.directory_map.fit_results,exact:true}).click()
  await page.locator('[data-testid="directory-map-marker"][data-area-key="DO:sosua"]').click();await checkCards(page,23);await checkMap(page)
  assert.equal(new URL(page.url()).searchParams.get('map_area'),'DO:sosua')
  assert(reads.some(r=>r.path==='/professionals'&&r.params.some(([k,v])=>k==='map_area'&&v==='DO:sosua')))
  assert(reads.some(r=>r.path==='/professionals/map'&&r.params.some(([k,v])=>k==='map_area'&&v==='DO:sosua')))
  await page.getByRole('button',{name:c.directory_map.clear_area,exact:true}).click();await checkCards(page);await checkMap(page)
  const choices=page.getByRole('list',{name:c.directory_map.area_choices,exact:true})
  await choices.getByRole('button',{name:/Cabarete/}).click();await checkCards(page,2);assert.equal(new URL(page.url()).searchParams.get('map_area'),'DO:cabarete')
  await page.getByRole('button',{name:c.directory_map.clear_area,exact:true}).click();await checkCards(page);await checkMap(page)
  stage=`${language}-${width}-detail`
  await cards(page).first().getByRole('button',{name:c.directory_search.view+': Synthetic Professional 01',exact:true}).click()
  await visible(page.getByTestId('professional-profile-preview'));assert.equal(await page.getByTestId('professional-profile-preview').getByRole('heading',{name:'Synthetic Professional 01',exact:true}).count(),1)
  assert(reads.some(r=>r.path==='/professionals/'+ID(1)))
  await page.getByRole('button',{name:c.directory_search.close,exact:true}).click();await hidden(page.getByTestId('professional-profile-preview'))
  stage=`${language}-${width}-map-recovery`;await fresh(page,'map503');await checkCards(page);await visible(page.getByTestId('directory-map-error'))
  assert.equal(await page.getByTestId('directory-map-canvas').count(),0)
  const listBefore=reads.filter(r=>r.path==='/professionals').length;mode='healthy'
  await page.getByTestId('directory-map-error').getByRole('button',{name:c.directory_map.retry,exact:true}).click();await checkMap(page);await checkCards(page)
  assert.equal(reads.filter(r=>r.path==='/professionals').length,listBefore)
  stage=`${language}-${width}-empty`;await fresh(page,'empty');await checkCards(page,0)
  await visible(page.getByTestId('directory-empty'));await checkMap(page);assert.equal(await page.getByTestId('directory-map-marker').count(),0);assert.equal(await page.getByTestId('directory-list-error').count(),0);assert.equal(await page.getByTestId('directory-map-error').count(),0)
  const fullMatrix=language==='en'&&width===390
  if(fullMatrix){
   for(const failure of ['mapmalformed','mapmismatch']){stage=`${failure}`;await fresh(page,failure);await checkCards(page);await visible(page.getByTestId('directory-map-error'));assert.equal(await page.getByTestId('directory-map-canvas').count(),0);assert.equal(await page.getByText('Synthetic forbidden aggregate detail',{exact:true}).count(),0)}
   stage='options-only-failure';await fresh(page,'options503');await checkCards(page);await checkMap(page);await visible(page.getByTestId('directory-options-error'))
   const optionsListBefore=reads.filter(r=>r.path==='/professionals').length;mode='healthy';await page.getByTestId('directory-options-error').getByRole('button',{name:c.directory_search.retry_options,exact:true}).click();await hidden(page.getByTestId('directory-options-error'));assert.equal(reads.filter(r=>r.path==='/professionals').length,optionsListBefore)
   stage='list503-retry';await fresh(page,'list503');await visible(page.getByTestId('directory-list-error'));assert.equal(await cards(page).count(),0);assert.equal(await page.getByTestId('directory-empty').count(),0)
   mode='healthy';await page.getByTestId('directory-list-error').getByRole('button',{name:c.retry,exact:true}).click();await checkCards(page)
   stage='stale-aborted-search';await fresh(page);await checkCards(page)
   const input=page.getByLabel(c.directory_search.search,{exact:true}),apply=page.getByRole('button',{name:c.directory_search.apply,exact:true})
   await input.fill('stale-old');await apply.click();await page.waitForFunction(()=>new URL(location.href).searchParams.get('q')==='stale-old');await sleep(100)
   await input.fill('stale-new');await apply.click();await checkCards(page,1);await visible(page.getByRole('heading',{name:'Synthetic newest result',exact:true}));await sleep(1500)
   assert.equal(await page.getByRole('heading',{name:'Synthetic obsolete result',exact:true}).count(),0)
   stage='detail404';await fresh(page,'detail404');await checkCards(page);await cards(page).first().getByRole('button',{name:c.directory_search.view+': Synthetic Professional 01',exact:true}).click();await visible(page.getByText(c.directory_search.unavailable,{exact:true}));assert.equal(await cards(page).count(),24);await page.getByRole('button',{name:c.directory_search.close,exact:true}).click()
   for(const denial of ['list401','map403','options403']){stage=denial;await fresh(page,denial);await visible(page.getByText(c.directory_search.auth_error,{exact:true}));assert.equal(await cards(page).count(),0);assert.equal(await page.getByTestId('directory-map-canvas').count(),0);assert.equal(await page.getByTestId('professional-profile-preview').count(),0)}
   stage='detail-access-revocation';await fresh(page);await checkCards(page);await cards(page).first().getByRole('checkbox').check();mode='detail403';await cards(page).first().getByRole('button',{name:c.directory_search.view+': Synthetic Professional 01',exact:true}).click();await visible(page.getByText(c.directory_search.auth_error,{exact:true}));assert.equal(await cards(page).count(),0);assert.equal(await page.getByTestId('professional-profile-preview').count(),0);assert.equal(await page.getByTestId('directory-map-canvas').count(),0)
  }
  if(language==='en'&&width===1280){
   stage='pagination';await fresh(page);await checkCards(page);const nav=page.getByRole('navigation',{name:c.directory_search.browse,exact:true});await nav.getByRole('button',{name:c.directory_search.next,exact:true}).click();await checkCards(page,1);await visible(page.getByRole('heading',{name:'Synthetic Professional 25',exact:true}));assert.equal(new URL(page.url()).searchParams.get('offset'),'24');assert.equal(await page.getByTestId('directory-map-marker').count(),2)
   stage='admin-shared-map';actor='admin';mode='healthy';reads=[];await page.goto(WEB+'/trade-contacts?workspace=admin',{waitUntil:'domcontentloaded'});await visible(page.getByRole('heading',{name:contact.name,exact:true}));await checkMap(page);await page.getByRole('button',{name:c.directory_map.zoom_in,exact:true}).click();await page.locator('[data-testid="directory-map-marker"][data-area-key="DO:sosua"]').click();await visible(page.getByRole('heading',{name:contact.name,exact:true}));assert(reads.some(r=>r.path==='/admin/trade-contacts'&&r.params.some(([k,v])=>k==='map_area'&&v==='DO:sosua')))
   for(const audience of [{actor:'buyer',workspace:'buyer',track:'buyer',primary:'role-buyer-roadmap'},{actor:'owner',workspace:'owner',track:'seller',primary:'role-seller-readiness'},{actor:'realtor',workspace:'realtor',track:'realtor',primary:'role-realtor-fieldwork'},{actor:'admin',workspace:'admin',track:'all',primary:null}]){
    stage='learning-default-'+audience.track;actor=audience.actor;reads=[]
    await page.goto(WEB+'/resources?workspace='+audience.workspace,{waitUntil:'domcontentloaded'})
    await visible(page.getByRole('heading',{name:learningCopies[language].title,exact:true}));await page.waitForFunction(track=>document.querySelector('#learning-track')?.value===track,audience.track)
    await visible(page.getByText(learningCopies[language].progressReady,{exact:true}))
    const headings=await page.locator('article h3').allTextContents()
    if(audience.primary){const primary=learningCatalog.modules.find(m=>m.id===audience.primary);assert.equal(headings[0],'1. '+primary.title[language])}
    if(['buyer','seller'].includes(audience.track))for(const excluded of ['role-admin-platform-workflow','dr-foundations','dr-service-marketing','dr-rentals-current-law','dr-property-operations','dr-aml-payment-integrity']){const title=learningCatalog.modules.find(m=>m.id===excluded).title[language];assert(headings.every(value=>!value.endsWith(title)))}
    if(audience.track==='all')assert.equal(headings.length,learningCatalog.modules.length)
    assert(reads.some(r=>r.path==='/learning/progress'));learningDefaults.push({actor:audience.actor,workspace:audience.workspace,selected_track:audience.track,primary:audience.primary,saved_track_did_not_override_audience:true,progress_writes:0})
   }
   stage='admin-published-reading-links';actor='admin';reads=[];await page.goto(WEB+'/editorial?workspace=admin',{waitUntil:'domcontentloaded'});await visible(page.getByRole('heading',{name:'Published reading',exact:true}))
   for(const href of ['/buying/#buyer-guide','/article/closing-costs-dr/','/article/living-cabarete-sosua/','/blog/']){const link=page.locator('a[href="https://ilovedrrealty.com'+href+'"]');assert.equal(await link.count(),1);assert.equal(await link.getAttribute('target'),'_blank');assert.equal(await link.getAttribute('rel'),'noopener noreferrer')}
   assert(reads.some(r=>r.path==='/admin/editorial'));publishedReadingLinks=true
  }
  stage=`${language}-${width}-image`;await fresh(page,'healthy','map_area=DO:cabarete');await checkCards(page,2);await checkMap(page)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
  const name=`${language}-${width}-professional-directory-repair.png`,png=await page.screenshot({path:'/evidence/'+name,fullPage:true})
  assert.equal(png.readUInt32BE(16),width)
  screenshots.push({name,width,height:png.readUInt32BE(20),bytes:png.length,sha256:createHash('sha256').update(png).digest('hex')})
  cases.push({language,width,healthy_list_and_approximate_map:true,legacy_optional_fields_omitted:true,...gestureProof,marker_and_area_list_filter:true,result_detail_correct:true,map503_keeps_cards_and_independent_retry:true,true_zero_is_not_error:true,full_error_access_stale_matrix:fullMatrix,admin_smoke:language==='en'&&width===1280,pagination:language==='en'&&width===1280,no_horizontal_overflow:true,fixture_is_not_production_or_backend_auth_proof:true})
  await context.close();closed++;currentPage=null
 }
 assert.equal(unexpected+pageErrors+refused+malformed,0);assert.equal(contexts,4);assert.equal(closed,4)
 assert.equal(learningDefaults.length,4);assert(publishedReadingLinks)
 const proof={status:'PASS',contexts,closed,cases,screenshots,learning_defaults:learningDefaults,published_reading_links:publishedReadingLinks,learning_or_editorial_writes:0,unexpected_requests:unexpected,page_errors:pageErrors,fixture_refused:refused,fixture_malformed:malformed,expected_external_blocked:externalBlocked,external_provider_dispatches:0,production_backend_connected:false,real_credentials:false,delayed_fixture_responses_completed:delayedCompleted,commit:process.env.GITHUB_SHA}
 await writeFile('/evidence/professional-directory-repair-proof.json',JSON.stringify(proof,null,2));console.log('PROFESSIONAL_DIRECTORY_REPAIR_BROWSER_RESULT '+JSON.stringify(proof))
}catch(e){const headings=currentPage&&!currentPage.isClosed()?await currentPage.locator('h1,h2,h3,[role="alert"]').allTextContents().catch(()=>[]):[];console.error('PROFESSIONAL_DIRECTORY_REPAIR_BROWSER_FAIL '+JSON.stringify({stage,name:e.name,message:e.message.slice(0,350),url:currentPage?.url(),requests:reads.slice(-8),headings:headings.slice(0,15).map(x=>x.slice(0,180)),page_errors:pageErrorDetails,unexpected,refused,malformed,contexts,closed}));throw e
}finally{if(browser)await browser.close();for(const server of servers)await new Promise(r=>server.close(r))}
