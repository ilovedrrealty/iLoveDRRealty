// Hosted-only: actual compiled Dashboard, owned synthetic API and generated WebP photos.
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
const copies=Object.fromEntries(await Promise.all(['en','es'].map(async language=>[language,JSON.parse(await readFile(`/work/apps/dashboard/src/locale/${language}/property_network.json`,'utf8'))])))
const ID=n=>'20000000-0000-4000-8000-'+String(n).padStart(12,'0')
const ACTOR=ID(9001),POST=ID(1),OTHER_POST=ID(2),TEXT_POST=ID(3),PHOTO1=ID(101),PHOTO2=ID(102),OTHER_PHOTO=ID(103)
const PROFILE_NAME='Synthetic member profile',CAPTION='Synthetic gallery: Cabarete progress',OTHER_CAPTION='Synthetic separate photo post',TEXT_CAPTION='Synthetic text-only post'
const GALLERY_NOTE='Synthetic photo-two reply <safe text>',WHOLE_NOTE='Synthetic whole-entry reply',DRAFT='Synthetic unsent gallery draft'
const author={user_code:71,display_name:PROFILE_NAME,avatar_media_id:null}
const profile={...author,bio:'Synthetic member biography only.',status_text:'Synthetic property project updates',visibility:'members',wall_policy:'own_only',comments_enabled:true,version:1,can_edit:false,cover_media_id:null}
const post=(id,body,media_ids)=>({id,profile_user_code:71,author,body,media_ids,status:'visible',can_moderate:false,can_comment:true,created_at:'2026-12-01T12:00:00Z'})
const postsFixture=[post(OTHER_POST,OTHER_CAPTION,[OTHER_PHOTO]),post(POST,CAPTION,[PHOTO1,PHOTO2]),post(TEXT_POST,TEXT_CAPTION,[])]
const seed=n=>({id:ID(1000+n),author,body:n===0?'Synthetic earlier whole-post note':`Synthetic earlier photo note ${n}`,media_id:n%2?PHOTO1:null,hidden:false,can_hide:false,created_at:'2026-12-01T12:00:00Z'})
const commentPath=`/property-network/posts/${POST}/comments`,profilePath='/property-network/profiles/71',wallPath=profilePath+'/posts'
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const rootGET=new Set(['/auth/me','/messaging/unread','/professionals/options',profilePath,wallPath])
let rows,reads,writes,saved,created,replays,failCommitted,denyNext,denials,media,photoReads,options,profileGets,wallGets
let refused=0,malformed=0,unexpected=0,pageErrors=0,externalBlocked=0
function reset(){rows=Array.from({length:31},(_,n)=>seed(n));reads=[];writes=[];saved=new Map();created=0;replays=0;failCommitted=true;denyNext=false;denials=0;media=null;photoReads=[];options=0;profileGets=0;wallGets=0}
function json(res,status,data){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','pragma':'no-cache','vary':'Cookie, Authorization'});res.end(JSON.stringify(data))}
function paged(items,total,page){return {items,total,page,page_size:30}}
async function intent(req){
 assert.equal(req.headers['content-type'],'application/json');assert(!req.headers['content-encoding'])
 if(req.headers['content-length'])assert(Number(req.headers['content-length'])<=8192)
 const chunks=[];let size=0
 for await(const chunk of req){size+=chunk.length;assert(size<=8192);chunks.push(chunk)}
 assert(size>0);const raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)),value=JSON.parse(raw)
 assert(value&&typeof value==='object'&&!Array.isArray(value));assert.deepEqual(Object.keys(value).sort(),['body','media_id','submission_id'])
 assert.match(value.submission_id,UUID);assert.equal(typeof value.body,'string');assert(value.body===value.body.trim()&&value.body.length>0&&[...value.body].length<=2000)
 assert(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value.body));assert(value.media_id===null||[PHOTO1,PHOTO2].includes(value.media_id))
 return {raw,value}
}
async function api(req,res){
 const u=new URL(req.url,API),p=u.pathname;assert.equal(req.headers.host,'127.0.0.1:8918')
 if(req.headers.origin){assert.equal(req.headers.origin,WEB);res.setHeader('access-control-allow-origin',WEB);res.setHeader('access-control-allow-credentials','true')}
 if(req.method==='OPTIONS'){
  assert.equal(p,commentPath);assert.equal(u.search,'');assert.equal(req.headers.origin,WEB)
  assert.equal(req.headers['access-control-request-method'],'POST');assert.equal(String(req.headers['access-control-request-headers']).toLowerCase(),'content-type')
  options++;res.writeHead(204,{'access-control-allow-methods':'POST','access-control-allow-headers':'Content-Type','cache-control':'no-store'});return res.end()
 }
 if(req.method==='GET'&&rootGET.has(p)){
  if(p===wallPath){wallGets++;assert.equal(u.search,'?page=1');return json(res,200,paged(postsFixture,3,1))}
  assert.equal(u.search,'')
  if(p==='/auth/me')return json(res,200,{id:ACTOR,user_code:9001,email:'admin@example.invalid',role:'admin',display_name:'Synthetic Admin',email_verified:true,status:'active'})
  if(p==='/messaging/unread')return json(res,200,{conversations:0,entries:0})
  if(p==='/professionals/options')return json(res,200,{categories:[],areas:[],languages:[],property_classes:[],provider_kinds:[],work_scopes:[]})
  profileGets++;return json(res,200,profile)
 }
 if(req.method==='GET'&&p.startsWith('/property-network/media/')){
  assert.equal(u.search,'');assert([PHOTO1,PHOTO2,OTHER_PHOTO].includes(p.split('/').at(-1)));assert(media)
  photoReads.push(p.split('/').at(-1));res.writeHead(200,{'content-type':'image/webp','cache-control':'no-store','pragma':'no-cache'});return res.end(media)
 }
 if(req.method==='GET'&&p===commentPath){
  assert.deepEqual([...u.searchParams.keys()],['page']);assert(['1','2'].includes(u.searchParams.get('page')))
  const page=Number(u.searchParams.get('page'));reads.push(page)
  if(denyNext){denyNext=false;denials++;return json(res,403,{detail:'synthetic_current_access_lost'})}
  return json(res,200,paged(rows.slice((page-1)*30,page*30),rows.length,page))
 }
 if(req.method==='POST'&&p===commentPath){
  assert.equal(u.search,'');assert.equal(req.headers.origin,WEB)
  const parsed=await intent(req);writes.push({post:POST,...parsed});const prior=saved.get(parsed.value.submission_id)
  if(prior){assert.equal(parsed.raw,prior.raw);assert.deepEqual(parsed.value,prior.intent);replays++;return json(res,200,prior.event)}
  const event={id:ID(4000+created),author,body:parsed.value.body,media_id:parsed.value.media_id,hidden:false,can_hide:false,created_at:new Date().toISOString()}
  rows.push(event);created++;saved.set(parsed.value.submission_id,{raw:parsed.raw,intent:parsed.value,event})
  if(failCommitted){failCommitted=false;return json(res,503,{detail:'synthetic_committed_response_unavailable'})}
  return json(res,201,event)
 }
 refused++;return json(res,405,{detail:'synthetic_unexpected_route_or_method'})
}
const asset=/^\/assets\/[A-Za-z0-9_.-]+\.(?:js|css|woff2|svg|png|webp)$/
const mimes={'.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.html':'text/html'}
async function staticFile(req,res){
 const u=new URL(req.url,WEB);assert.equal(req.headers.host,'127.0.0.1:4175');if(req.method!=='GET')return json(res,405,{})
 const p=u.pathname;let file
 if(p==='/'||p==='/property-network')file=path.join(ROOT,'index.html')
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
let browser,contexts=0,closed=0,stage='launch',currentPage,placeholderState=null
const cases=[],screenshots=[],pageErrorDetails=[]
const visible=locator=>locator.waitFor({state:'visible',timeout:15000})
const frame=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const formatted=(value,data)=>value.replace(/\{\{(\w+)\}\}/g,(_,key)=>String(data[key]))
async function chooseTab(page,c,name,dialog){
 if(dialog)page.once('dialog',d=>dialog==='accept'?d.accept():d.dismiss())
 await page.getByRole('tab',{name:c.social_profile.tabs[name],exact:true}).click();await frame(page)
}
async function openThread(card,c){await card.getByRole('button',{name:c.comments,exact:true}).click();await visible(card.getByText(c.photo_comments_scope,{exact:true}))}
async function waitEmpty(card){await card.locator('textarea').evaluate(el=>new Promise((resolve,reject)=>{let n=0;const poll=()=>{if(el.value==='')resolve();else if(++n>150)reject(new Error('Composer did not clear'));else setTimeout(poll,50)};poll()}))}
try{
 browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']})
 for(const language of ['en','es'])for(const width of [390,1280]){
  reset();stage=`${language}-${width}`;placeholderState=null
  const c=copies[language],context=await browser.newContext({viewport:{width,height:900},locale:language,timezoneId:'America/Santo_Domingo',serviceWorkers:'block'});contexts++
  await context.addInitScript(l=>{
   localStorage.setItem('ildr_lang',l)
   // The isolated container has no external network; only our localhost fixture is reachable.
   Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true})
  },language)
  await context.route('**/*',route=>{const request=route.request(),u=new URL(request.url()),method=request.method()
   if(u.origin===WEB&&method==='GET'&&['/','/property-network','/favicon.ico'].includes(u.pathname)||u.origin===WEB&&method==='GET'&&asset.test(u.pathname))return route.continue()
   if(u.origin===API&&(method==='GET'&&rootGET.has(u.pathname)||method==='GET'&&u.pathname.startsWith('/property-network/media/')||u.pathname===commentPath&&['GET','POST','OPTIONS'].includes(method)))return route.continue()
   if(method==='GET'&&((u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client')||u.origin==='https://fonts.googleapis.com')){externalBlocked++;return route.abort('blockedbyclient')}
   unexpected++;return route.abort('blockedbyclient')
  })
  const page=await context.newPage();currentPage=page
  page.on('pageerror',e=>{pageErrors++;if(pageErrorDetails.length<4)pageErrorDetails.push({name:e.name,message:e.message.slice(0,200)})});page.on('popup',()=>{unexpected++})
  const data=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;const ctx=canvas.getContext('2d');ctx.fillStyle='#143b46';ctx.fillRect(0,0,640,360);ctx.fillStyle='#edd49a';ctx.fillRect(36,44,568,20);ctx.font='bold 32px sans-serif';ctx.fillText('SYNTHETIC PROGRESS PHOTO',36,145);ctx.font='24px sans-serif';ctx.fillText('Owned browser fixture - no customer media',36,205);return canvas.toDataURL('image/webp').split(',')[1]})
  media=Buffer.from(data,'base64');assert.equal(media.toString('ascii',0,4),'RIFF');assert.equal(media.toString('ascii',8,12),'WEBP');assert(media.length>100)
  stage=`${language}-${width}-load`;await page.goto(WEB+'/property-network?workspace=admin&tab=people&member=71',{waitUntil:'domcontentloaded'})
  const profileRoot=page.getByTestId('network-social-profile')
  await visible(profileRoot.getByRole('heading',{name:PROFILE_NAME,exact:true}));await visible(profileRoot.getByText(CAPTION,{exact:true}));assert.equal(reads.length,0)
  assert.equal(await profileRoot.getByRole('button',{name:c.comments,exact:true}).count(),3)
  stage=`${language}-${width}-gallery`;await chooseTab(page,c,'photos')
  const card=profileRoot.locator('article').filter({has:page.getByText(CAPTION,{exact:true})})
  assert.equal(await card.count(),1);assert.equal(await profileRoot.getByRole('button',{name:c.comments,exact:true}).count(),2)
  assert.equal(await profileRoot.getByText(TEXT_CAPTION,{exact:true}).count(),0);assert.equal(reads.length,0)
  const imgs=profileRoot.locator('img');assert.equal(await imgs.count(),3);for(const img of await imgs.all())await img.evaluate(el=>el.complete&&el.naturalWidth>0?true:new Promise((resolve,reject)=>{el.addEventListener('load',()=>el.naturalWidth>0?resolve(true):reject(new Error('Empty fixture image')),{once:true});el.addEventListener('error',()=>reject(new Error('Invalid WebP fixture')),{once:true})}))
  await openThread(card,c);await visible(card.getByText('Synthetic earlier whole-post note',{exact:true}));assert.deepEqual(reads,[1])
  assert.equal(await card.locator('form').count(),0);assert.equal(await card.locator('select option').count(),3)
  const placeholder=card.locator('option[value=""]')
  placeholderState={...await placeholder.evaluate(el=>({nativeDisabled:el.disabled,outerHTML:el.outerHTML.slice(0,500)})),playwrightDisabled:await placeholder.isDisabled()}
  assert.equal(placeholderState.nativeDisabled,true)
  assert.deepEqual(await card.locator('select option').evaluateAll(nodes=>nodes.map(n=>n.value)),['',PHOTO1,PHOTO2])
  assert.equal(await card.getByText(formatted(c.page,{page:1,pages:2,count:31}),{exact:true}).count(),1)
  stage=`${language}-${width}-explicit-photo-uncertain`;await card.locator('select').selectOption(PHOTO2)
  await card.locator('textarea').fill(GALLERY_NOTE);await card.getByRole('button',{name:c.save_entry,exact:true}).click();await visible(card.getByText(c.uncertain_submission,{exact:true}))
  assert.equal(writes.length,1);assert.equal(created,1);assert.equal(writes[0].post,POST);assert.equal(writes[0].value.media_id,PHOTO2);assert.equal(writes[0].value.body,GALLERY_NOTE)
  assert.equal(await card.locator('textarea').isDisabled(),true)
  await chooseTab(page,c,'activity','dismiss');assert.equal(await page.getByRole('tab',{name:c.social_profile.tabs.photos,exact:true}).getAttribute('aria-selected'),'true')
  assert.equal(await card.locator('textarea').inputValue(),GALLERY_NOTE);assert.equal(writes.length,1)
  await card.getByRole('button',{name:c.retry_same,exact:true}).click();await waitEmpty(card)
  assert.equal(writes.length,2);assert.equal(writes[0].raw,writes[1].raw);assert.equal(created,1);assert.equal(replays,1)
  stage=`${language}-${width}-activity-whole-entry`;await chooseTab(page,c,'activity')
  assert.equal(await card.getByRole('button',{name:c.comments,exact:true}).count(),1)
  await card.getByRole('button',{name:c.comments,exact:true}).click();await visible(card.locator('select'))
  assert.equal(await card.locator('select').inputValue(),'');assert.equal(await card.locator('textarea').inputValue(),'')
  await card.locator('textarea').fill(WHOLE_NOTE);await card.getByRole('button',{name:c.save_entry,exact:true}).click();await waitEmpty(card)
  assert.equal(writes.length,3);assert.equal(created,2);assert.equal(writes[2].value.media_id,null);assert.equal(writes[2].value.body,WHOLE_NOTE)
  stage=`${language}-${width}-mode-draft-guard`;await chooseTab(page,c,'photos');await openThread(card,c)
  assert.equal(await card.locator('form').count(),0);await card.locator('select').selectOption(PHOTO2);await card.locator('textarea').fill(DRAFT)
  await chooseTab(page,c,'activity','dismiss');assert.equal(await card.locator('textarea').inputValue(),DRAFT);assert.equal(await card.locator('select').inputValue(),PHOTO2)
  await chooseTab(page,c,'activity','accept');assert.equal(await card.locator('textarea').count(),0)
  await card.getByRole('button',{name:c.comments,exact:true}).click();await visible(card.locator('select'));assert.equal(await card.locator('select').inputValue(),'');assert.equal(await card.locator('textarea').inputValue(),'')
  stage=`${language}-${width}-photo-thread-layout`;await chooseTab(page,c,'photos');await openThread(card,c);assert.equal(await card.locator('form').count(),0)
  await card.locator('select').selectOption(PHOTO2)
  const nav=card.getByRole('navigation',{name:c.pagination,exact:true});await nav.getByRole('button',{name:c.next,exact:true}).click()
  await visible(card.getByText(GALLERY_NOTE,{exact:true}));await visible(card.getByText(WHOLE_NOTE,{exact:true}));assert.equal(reads.at(-1),2)
  assert.equal(await card.getByText(formatted(c.page,{page:2,pages:2,count:33}),{exact:true}).count(),1)
  assert.equal(await card.locator('article').count(),3);assert.equal(await card.locator('script').count(),0)
  assert.equal(await card.locator('select').inputValue(),PHOTO2);assert.equal(await card.locator('textarea').inputValue(),'')
  await frame(page);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true)
  assert.equal(await profileRoot.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);assert.equal(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true)
  const imageName=`${language}-${width}-profile-photo-comments.png`,bytes=await page.screenshot({path:'/evidence/'+imageName,fullPage:true})
  screenshots.push({name:imageName,width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')})
  stage=`${language}-${width}-current-access-denial`;denyNext=true;await card.getByRole('button',{name:c.refresh,exact:true}).click()
  await profileRoot.getByRole('heading',{name:PROFILE_NAME,exact:true}).waitFor({state:'detached',timeout:15000})
  await visible(profileRoot.getByText(c.error_access,{exact:true}));assert.equal(await profileRoot.locator('textarea,img,select,article').count(),0)
  for(const text of [CAPTION,OTHER_CAPTION,GALLERY_NOTE,WHOLE_NOTE,DRAFT])assert.equal(await profileRoot.getByText(text,{exact:true}).count(),0)
  assert.equal(denials,1);assert.equal(writes.length,3);assert.equal(created,2);assert.equal(replays,1);assert.equal(saved.size,2)
  assert.equal(new Set(rows.map(row=>row.id)).size,33);assert(photoReads.every(id=>[PHOTO1,PHOTO2,OTHER_PHOTO].includes(id)))
  cases.push({language,width,lazy_comments:true,one_shared_thread_per_photo_post:true,explicit_photo_required:true,correct_post_and_media_id:true,
   post_wide_page_31_then_33:true,generated_valid_webp:true,commit_then_503:true,exact_retry_200_one_record:true,pending_navigation_rejected:true,
   activity_whole_entry_null:true,draft_navigation_rejected_and_accepted:true,approved_mode_change_clears_wrong_target:true,
   access_403_clears_profile_photos_and_drafts:true,no_horizontal_overflow:true,placeholder:placeholderState,comment_reads:reads.slice(),comment_posts:writes.length,created,replays,cors_preflights:options})
  await context.close();closed++;currentPage=null
 }
 assert.equal(unexpected+pageErrors+refused+malformed,0);assert.equal(contexts,4);assert.equal(closed,4)
 const proof={status:'PASS',contexts,closed,cases,screenshots,unexpected_requests:unexpected,page_errors:pageErrors,fixture_refused:refused,fixture_malformed:malformed,
  expected_external_blocked:externalBlocked,external_provider_dispatches:0,production_backend_connected:false,real_credentials:false,commit:process.env.GITHUB_SHA}
 await writeFile('/evidence/profile-photo-comments-proof.json',JSON.stringify(proof,null,2));console.log('PROFILE_PHOTO_COMMENTS_BROWSER_RESULT '+JSON.stringify(proof))
}catch(e){
 const headings=currentPage&&!currentPage.isClosed()?await currentPage.locator('h1,h2,h3,h4,[role="alert"]').allTextContents().catch(()=>[]):[]
 const online=currentPage&&!currentPage.isClosed()?await currentPage.evaluate(()=>navigator.onLine).catch(()=>null):null
 console.error('PROFILE_PHOTO_COMMENTS_BROWSER_FAIL '+JSON.stringify({stage,name:e.name,message:e.message.slice(0,350),url:currentPage?.url(),online,profile_gets:profileGets,wall_gets:wallGets,comment_reads:reads,placeholder:placeholderState,headings:headings.slice(0,35).map(s=>s.slice(0,140)),page_errors:pageErrorDetails,unexpected,refused,malformed,contexts,closed}))
 throw e
}finally{if(browser)await browser.close();for(const server of servers)await new Promise(r=>server.close(r))}
