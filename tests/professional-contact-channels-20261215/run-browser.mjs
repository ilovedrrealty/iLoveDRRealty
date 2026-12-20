// Compiled Dashboard, synthetic local member and GET-only API. No real backend/provider.
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import { readFile, writeFile, realpath, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { chromium } from '/browser-deps/node_modules/playwright-core/index.mjs'
assert.equal(process.env.GITHUB_ACTIONS,'true')
assert.equal(process.env.GITHUB_REPOSITORY,'ilovedrrealty/iLoveDRRealty')
assert.match(process.env.GITHUB_SHA??'',/^[a-f0-9]{40}$/)
const WEB='http://127.0.0.1:4175',API='http://127.0.0.1:8918',ROOT='/work/apps/dashboard/dist'
const ID=n=>'61000000-0000-4000-8000-'+String(n).padStart(12,'0')
const copies={}
for(const lang of ['en','es'])copies[lang]=JSON.parse(await readFile(`/work/apps/dashboard/src/locale/${lang}/professionals.json`,'utf8'))
const base={contact_name:'Synthetic business contact',category_ids:['property_law'],provider_kind_ids:[],property_class_ids:[],work_scope_ids:[],custom_services:[],service_area_ids:['sosua'],descriptions:{en:'Synthetic public business description.',es:'Descripción pública sintética.'},languages:['en','es'],public_phone:'',public_email:'',public_whatsapp:'',website_url:'',photo_url:'',google_profile_url:'',google_maps_embed_url:'',approved_at:'2026-12-15T00:00:00Z'}
const records=[
 {...base,id:ID(1),business_name:'Synthetic Email One',public_phone:'+18095550101',public_email:'one@synthetic.example'},
 {...base,id:ID(2),business_name:'Synthetic Phone Only',public_phone:'+18095550102'},
 {...base,id:ID(3),business_name:'Synthetic Email Two',public_email:'two@synthetic.example',website_url:'https://example.com/'},
 {...base,id:ID(4),business_name:'Synthetic WhatsApp National',public_whatsapp:'+18095550104',service_area_ids:['nationwide']},
 {...base,id:ID(5),business_name:'Synthetic Legacy None',public_phone:'invalid',public_email:'invalid',website_url:'http://example.com/'},
]
const options={categories:[{id:'property_law',label:{en:'Property law',es:'Derecho inmobiliario'}}],areas:[{id:'sosua',label:{en:'Sosúa',es:'Sosúa'}},{id:'nationwide',label:{en:'Nationwide',es:'Todo el país'}}],languages:[{id:'en',label:{en:'English',es:'Inglés'}},{id:'es',label:{en:'Spanish',es:'Español'}}],provider_kinds:[],property_classes:[],work_scopes:[]}
const asset=/^\/assets\/[A-Za-z0-9_.-]+\.(js|css|png|svg|webp|woff2)$/
let reads=[],refused=0,malformed=0,writes=0
function json(res,status,data){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(data))}
function matching(channel){return records.filter(r=>channel===''||channel==='email'&&!!r.public_email.includes('@')||channel==='phone'&&r.public_phone.startsWith('+')||channel==='whatsapp'&&r.public_whatsapp.startsWith('+')||channel==='website'&&r.website_url.startsWith('https://')||channel==='no_contact'&&r.id===ID(5))}
function mapFor(items){const mapped=items.filter(r=>r.service_area_ids.includes('sosua')).length;return{total:items.length,mapped_total:mapped,unmapped_total:items.length-mapped,complete:true,areas:mapped?[{area_key:'DO:sosua',label:'Sosúa',latitude:19.75,longitude:-70.52,reference_country_code:'DO',precision:'area_reference',purpose:'service_area',source_kind:'existing_area_catalog',source_reference:'apps/landing/src/data/searchData.ts@7ec86e649fa1830fa159274759e22212035469bb',area_kind:'popular_locality',record_count:mapped}]:[],catalog:{id:'existing-dr-area-references-v1',reference_country_code:'DO',source_reference:'apps/landing/src/data/searchData.ts@7ec86e649fa1830fa159274759e22212035469bb',purpose:'approximate_area_references'}}}
async function api(req,res){
 assert.equal(req.headers.host,'127.0.0.1:8918');assert.equal(req.headers.authorization,undefined)
 if(req.headers.origin){assert.equal(req.headers.origin,WEB);res.setHeader('access-control-allow-origin',WEB);res.setHeader('access-control-allow-credentials','true')}
 const u=new URL(req.url,API),p=u.pathname,m=req.method
 if(m!=='GET'){writes++;refused++;return json(res,405,{detail:'GET-only synthetic boundary'})}
 assert(reads.length<1000)
 if(p==='/auth/me'){reads.push({kind:'auth'});return json(res,200,{id:ID(99),user_code:9100,email:'synthetic@example.invalid',role:'realtor',display_name:'Synthetic Realtor',email_verified:true,status:'active'})}
 if(p==='/messaging/unread'){reads.push({kind:'unread'});return json(res,200,{conversations:0,entries:0})}
 if(p==='/professionals/options'){reads.push({kind:'options'});return json(res,200,options)}
 if(p==='/professionals'||p==='/professionals/map'){
  const known=['q','category','area','language','provider_kind','property_class','work_scope','map_area','location_status','limit','offset','contact_channel']
  assert([...u.searchParams.keys()].every(k=>known.includes(k)));assert(u.searchParams.getAll('contact_channel').length<=1)
  const channel=u.searchParams.get('contact_channel')??'';assert(['','phone','email','whatsapp','website','no_contact'].includes(channel))
  assert(!(u.searchParams.get('q')??''));assert.equal(u.searchParams.getAll('category').length,0);assert.equal(u.searchParams.getAll('area').length,0)
  for(const key of ['language','provider_kind','property_class','work_scope','map_area','location_status'])assert(!(u.searchParams.get(key)??''))
  const items=matching(channel),kind=p.endsWith('/map')?'map':'list',offset=Number(u.searchParams.get('offset')??0),limit=Number(u.searchParams.get('limit')??24)
  assert(Number.isSafeInteger(offset)&&offset>=0&&Number.isSafeInteger(limit)&&limit>=1&&limit<=50)
  reads.push({kind,channel,total:items.length,offset,limit,unmapped:items.filter(r=>r.id===ID(4)).length})
  return json(res,200,kind==='map'?mapFor(items):{items:items.slice(offset,offset+limit),total:items.length,limit,offset})
 }
 if(p.startsWith('/professionals/')){const id=p.slice('/professionals/'.length),record=records.find(r=>r.id===id);assert(record);reads.push({kind:'detail',id});return json(res,200,{...record,owner:{email:'PRIVATE_OWNER_CANARY'},draft:{public_email:'PRIVATE_DRAFT_CANARY'}})}
 refused++;return json(res,404,{detail:'unexpected_synthetic_route'})
}
async function staticFile(req,res){
 const u=new URL(req.url,WEB),p=u.pathname;assert.equal(req.method,'GET');assert.equal(req.headers.host,'127.0.0.1:4175')
 if(p==='/favicon.ico'){res.writeHead(204);return res.end()}
 let target
 if(p==='/'||p==='/professional-directory')target=path.join(ROOT,'index.html')
 else if(asset.test(p)&&!u.search)target=path.join(ROOT,p.slice(1))
 else{refused++;res.writeHead(404);return res.end()}
 const file=await realpath(target);assert(file.startsWith(ROOT+'/'));assert((await stat(file)).size<20*1024*1024)
 const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'}[path.extname(file)]
 res.writeHead(200,{'content-type':mime,'cache-control':'no-store'});res.end(await readFile(file))
}
const servers=[]
for(const[port,handler]of[[8918,api],[4175,staticFile]]){const server=http.createServer((req,res)=>Promise.resolve(handler(req,res)).catch(error=>{malformed++;console.error('CONTACT_FIXTURE_ERROR',String(error.message).slice(0,160));if(!res.headersSent)json(res,400,{detail:'fixture_contract'});else res.destroy()}));await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));servers.push(server)}
let browser,activePage,contexts=0,closed=0,unexpected=0,pageErrors=0,externalBlocked=0,stage='launch',step='initial'
const openContexts=new Set(),cases=[],screenshots=[],downloads=[]
const fmt=(value,args={})=>value.replace(/\{\{(\w+)\}\}/g,(_,key)=>String(args[key]??''))
const button=(p,name)=>p.getByRole('button',{name,exact:true})
async function waitFor(fn,label){const end=Date.now()+15000;while(Date.now()<end){if(await fn())return;await new Promise(resolve=>setTimeout(resolve,25))}throw Error(label)}
const root=p=>p.getByTestId('professional-directory')
const channel=p=>root(p).getByRole('combobox',{name:copies[languageOf(p)].contact_channel.label,exact:true})
const languageOf=p=>p.__syntheticLanguage
async function openFilters(p){const detail=root(p).locator('form > details');if(!await detail.evaluate(e=>e.open))await detail.locator('summary').first().click()}
async function loaded(p,filter,count){await waitFor(async()=>await root(p).getByTestId('professional-directory-card').count()===count&&await root(p).getByTestId('directory-map-loading').count()===0&&await root(p).getByTestId('directory-map-error').count()===0&&reads.findLast(r=>r.kind==='list')?.channel===filter&&reads.findLast(r=>r.kind==='map')?.channel===filter,'LIST_MAP_NOT_READY');const listed=reads.findLast(r=>r.kind==='list'),mapped=reads.findLast(r=>r.kind==='map');assert.equal(listed.total,count);assert.equal(mapped.total,count)}
async function capture(p,language,width,view){
 await p.evaluate(()=>document.fonts.ready)
 const g=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}));assert(g.width===width&&g.scroll<=width+1&&g.height<=16000,'RESPONSIVE_GEOMETRY')
 const name=`${language}-${width}-${view}.png`,png=await p.screenshot({fullPage:true,animations:'disabled'});assert(png.length>10000&&png.length<5*1024*1024)
 await writeFile('/evidence/'+name,png,{flag:'wx',mode:0o600});screenshots.push({name,width,height:png.readUInt32BE(20),bytes:png.length,sha256:createHash('sha256').update(png).digest('hex')})
}
function csvRows(value){
 assert(value.startsWith('\uFEFF'));value=value.slice(1);const rows=[];let row=[],cell='',quoted=false
 for(let i=0;i<value.length;i++){const c=value[i];if(c==='"'){if(quoted&&value[i+1]==='"'){cell+='"';i++}else quoted=!quoted}else if(c===','&&!quoted){row.push(cell);cell=''}else if(c==='\n'&&!quoted){row.push(cell);rows.push(row);row=[];cell=''}else if(c!=='\r'||quoted)cell+=c}
 assert(!quoted&&row.length===0&&cell==='');return rows
}
async function columns(dialog,e){for(const key of ['contact_name','categories','service_areas','languages','description','whatsapp','website'])await dialog.getByRole('checkbox',{name:e.fields[key],exact:true}).uncheck()}
async function downloadCSV(p,dialog,language,width,kind,expectedNames){
 const e=copies[language].contact_export,before=reads.length,event=p.waitForEvent('download',{timeout:15000});await button(dialog,e.download).click();const file=await event
 assert.match(file.suggestedFilename(),/^professionals-\d{4}-\d{2}-\d{2}\.csv$/)
 const stream=await file.createReadStream();assert(stream);const chunks=[];let bytes=0;for await(const part of stream){bytes+=part.length;assert(bytes<250000);chunks.push(part)}
 const raw=Buffer.concat(chunks),text=raw.toString('utf8'),matrix=csvRows(text);assert.deepEqual(matrix[0],[e.fields.business_name,e.fields.phone,e.fields.email]);assert.equal(matrix.length,expectedNames.length+1)
 assert.deepEqual(new Set(matrix.slice(1).map(r=>r[0])),new Set(expectedNames));assert(!/PRIVATE|Synthetic Phone Only|Synthetic WhatsApp National|Synthetic Legacy None/.test(text))
 const first=matrix.find(r=>r[0]===records[0].business_name);assert(first);assert.equal(first[1],"'"+records[0].public_phone);assert.equal(first[2],records[0].public_email)
 const delta=reads.slice(before).filter(r=>['list','map','detail'].includes(r.kind))
 if(kind==='selected')assert.deepEqual(delta,[{kind:'detail',id:ID(1)}])
 else{assert.equal(delta.length,1);assert.equal(delta[0].kind,'list');assert.equal(delta[0].channel,'email');assert.equal(delta[0].offset,0)}
 downloads.push({language,width,kind,rows:expectedNames.length,columns:3,bytes,sha256:createHash('sha256').update(raw).digest('hex'),fresh_scope:true});await file.delete()
}
try{
 browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']})
 for(const language of['en','es'])for(const width of[390,1280]){
  stage=`${language}-${width}`;step='initial';reads=[]
  const context=await browser.newContext({viewport:{width,height:900},locale:language,serviceWorkers:'block',acceptDownloads:true});contexts++;openContexts.add(context)
  await context.addInitScript(language=>{localStorage.setItem('ildr_lang',language);Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true})},language)
  await context.route('**/*',route=>{const r=route.request(),u=new URL(r.url()),m=r.method();if(u.protocol==='blob:'&&u.origin===WEB&&m==='GET')return route.continue();if(u.origin===WEB&&m==='GET'&&(['/','/professional-directory','/favicon.ico'].includes(u.pathname)||asset.test(u.pathname)))return route.continue();if(u.origin===API&&m==='GET'&&(['/auth/me','/messaging/unread','/professionals/options','/professionals','/professionals/map'].includes(u.pathname)||/^\/professionals\/[a-f0-9-]{36}$/.test(u.pathname)))return route.continue();if(m==='GET'&&((u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client')||u.origin==='https://fonts.googleapis.com')){externalBlocked++;return route.abort('blockedbyclient')}unexpected++;console.error('UNEXPECTED_CONTACT_REQUEST',m,u.origin+u.pathname);return route.abort('blockedbyclient')})
  const p=await context.newPage(),c=copies[language],e=c.contact_export;p.__syntheticLanguage=language;activePage=p
  p.on('pageerror',error=>{pageErrors++;console.error('CONTACT_PAGE_ERROR',String(error.message).slice(0,160))})
  await p.goto(WEB+'/professional-directory?workspace=realtor',{waitUntil:'domcontentloaded'});await loaded(p,'',5);await openFilters(p)
  step='draft_not_applied';const before=reads.filter(r=>['list','map'].includes(r.kind)).length;await channel(p).selectOption('email');await new Promise(resolve=>setTimeout(resolve,400));assert.equal(reads.filter(r=>['list','map'].includes(r.kind)).length,before);assert.equal(new URL(p.url()).searchParams.has('contact_channel'),false);assert.equal(await root(p).getByTestId('professional-directory-card').count(),5)
  step='apply_email';await button(root(p).locator('form'),c.directory_search.apply).click();await loaded(p,'email',2);assert.equal(new URL(p.url()).searchParams.get('contact_channel'),'email');assert.equal(await channel(p).inputValue(),'email');await capture(p,language,width,'filtered')
  step='selected_download';await root(p).getByRole('checkbox',{name:fmt(e.select_contact,{name:records[0].business_name}),exact:true}).check();await button(root(p),e.open).click();let dialog=p.getByRole('dialog',{name:e.title,exact:true});await dialog.waitFor({state:'visible'});assert(await dialog.getByRole('radio',{name:fmt(e.selected_scope,{count:1}),exact:true}).isChecked());await columns(dialog,e);await capture(p,language,width,'export');await downloadCSV(p,dialog,language,width,'selected',[records[0].business_name]);await button(dialog,e.close).last().click()
  step='channel_change_and_national';await channel(p).selectOption('whatsapp');await button(root(p).locator('form'),c.directory_search.apply).click();await loaded(p,'whatsapp',1);assert.equal(reads.findLast(r=>r.kind==='map').unmapped,1);assert.equal(await root(p).getByRole('checkbox',{checked:true}).count(),0)
  step='clear';await button(root(p).locator('form'),c.directory_search.clear).click();await loaded(p,'',5);assert.equal(await channel(p).inputValue(),'');assert.equal(new URL(p.url()).searchParams.has('contact_channel'),false)
  step='url_restore_and_filtered_download';await p.goto(WEB+'/professional-directory?workspace=realtor&contact_channel=email',{waitUntil:'domcontentloaded'});await loaded(p,'email',2);await openFilters(p);assert.equal(await channel(p).inputValue(),'email');await button(root(p),e.open).click();dialog=p.getByRole('dialog',{name:e.title,exact:true});await dialog.waitFor({state:'visible'});assert(await dialog.getByRole('radio',{name:fmt(e.filtered_scope,{count:2}),exact:true}).isChecked());await columns(dialog,e);await downloadCSV(p,dialog,language,width,'filtered',[records[0].business_name,records[2].business_name]);await button(dialog,e.close).last().click()
  step='no_listed_method';await p.goto(WEB+'/professional-directory?workspace=realtor&contact_channel=no_contact',{waitUntil:'domcontentloaded'});await loaded(p,'no_contact',1);await openFilters(p);assert.equal(await channel(p).inputValue(),'no_contact');assert.equal(await channel(p).getByRole('option',{name:language==='en'?'Website listed':'Sitio web publicado',exact:true}).count(),1)
  step='unsupported_and_duplicate_url';const count=reads.filter(r=>['list','map'].includes(r.kind)).length
  for(const query of['contact_channel=unknown','contact_channel=email&contact_channel=email']){await p.goto(WEB+'/professional-directory?workspace=realtor&'+query,{waitUntil:'domcontentloaded'});await root(p).getByTestId('directory-list-error').waitFor({state:'visible'});assert.equal(reads.filter(r=>['list','map'].includes(r.kind)).length,count);assert.equal(await root(p).getByTestId('professional-directory-card').count(),0);assert.equal(await button(root(p),e.open).count(),0)}
  step='explicit_clear_invalid';await button(root(p).locator('form'),c.directory_search.clear).click();await loaded(p,'',5)
  const geometry=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert(geometry.width===width&&geometry.scroll<=width+1)
  cases.push({language,width,draft_does_not_apply:true,applied_list_map_parity:true,selected_download_scope:true,checked_columns_only:true,channel_change_clears_selection:true,explicit_whatsapp_unmapped:true,reset_clears_channel:true,url_restores_channel:true,filtered_download_scope:true,website_label_semantics:true,invalid_repeated_refused:true,no_horizontal_overflow:true})
  await context.close();openContexts.delete(context);closed++;activePage=null;console.log('PROFESSIONAL_CONTACT_CHANNELS_JOURNEY_PASS',language,width)
 }
 assert.equal(contexts,4);assert.equal(closed,4);assert.equal(cases.length,4);assert.equal(screenshots.length,8);assert.equal(downloads.length,8);assert.equal(unexpected,0);assert.equal(pageErrors,0);assert.equal(refused,0);assert.equal(malformed,0);assert.equal(writes,0)
 const proof={status:'PASS',source:process.env.GITHUB_SHA,contexts,closed,cases,screenshots,downloads,unexpected_requests:unexpected,page_errors:pageErrors,fixture_refused:refused,fixture_malformed:malformed,fixture_writes:writes,compiled_dashboard:true,production_backend_connected:false,real_credentials:false,external_provider_dispatches:0,blocked_external_reads:externalBlocked,visual_review_pending:true}
 await writeFile('/evidence/contact-channel-proof.json',JSON.stringify(proof),{flag:'wx',mode:0o600});console.log('PROFESSIONAL_CONTACT_CHANNELS_BROWSER_RESULT',JSON.stringify(proof))
}catch(error){let ui=null;try{if(activePage&&!activePage.isClosed())ui=await activePage.evaluate(()=>({path:location.pathname,query:location.search,dialogs:document.querySelectorAll('[role=dialog]').length,alerts:document.querySelectorAll('[role=alert]').length,width:innerWidth,scroll:document.documentElement.scrollWidth}))}catch{}console.error('PROFESSIONAL_CONTACT_CHANNELS_BROWSER_FAILURE',JSON.stringify({stage,step,message:String(error.message).slice(0,3000),ui,reads:reads.slice(-15)}));process.exitCode=1}
finally{for(const context of openContexts)await context.close().catch(()=>{});if(browser)await browser.close();await Promise.all(servers.map(server=>new Promise(resolve=>{server.close(resolve);server.closeIdleConnections()})))}
