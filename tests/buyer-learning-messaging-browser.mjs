// Real compiled Dashboard; all API identities, data and writes are isolated synthetic fixtures.
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import { readFile, writeFile, realpath, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { chromium } from '/browser-deps/node_modules/playwright-core/index.mjs'

assert.equal(process.env.GITHUB_ACTIONS,'true')
assert.equal(process.env.GITHUB_REPOSITORY,'ilovedrrealty/iLoveDRRealty')
assert.match(process.env.GITHUB_SHA ?? '',/^[a-f0-9]{40}$/)
const WEB='http://127.0.0.1:4175',API='http://127.0.0.1:8918',ROOT='/work/apps/dashboard/dist'
const catalog=JSON.parse(await readFile('/work/apps/dashboard/src/data/learningCatalog.json','utf8'))
const copies={}
for(const language of ['en','es'])copies[language]={}
for(const language of ['en','es'])for(const namespace of ['learning','inbox'])copies[language][namespace]=JSON.parse(await readFile(`/work/apps/dashboard/src/locale/${language}/${namespace}.json`,'utf8'))
const workshopIds=['dr-confotur-evidence-workshop','dr-title-parcel-reconciliation','dr-conditional-funds-workshop','dr-finance-fx-workshop','dr-seasonal-rental-lab','dr-closing-cost-control']
const workshops=workshopIds.map(id=>{const value=catalog.modules.find(module=>module.id===id);assert(value?.scenario && value.quiz.length===3);return value})
const legacy=catalog.modules.find(module=>module.id==='dr-title-due-diligence');assert(legacy)
assert.equal(catalog.version,'dr-learning-2026-12-13-v1')
const ID=n=>'50000000-0000-4000-8000-'+String(n).padStart(12,'0')
const actor={id:ID(1),user_code:1,display_name:'Synthetic Buyer',role:'buyer'}
const agent={id:ID(2),user_code:2,display_name:'Synthetic Assigned Agent',role:'realtor'}
const recipients=[{...agent,relationship:'assigned_agent'},...Array.from({length:24},(_,i)=>({id:ID(i+3),user_code:i+3,display_name:'Synthetic Admin '+String(i+1).padStart(2,'0'),role:'admin',relationship:'admin'}))]
const policy={policy_version:'native-inbox-v1',admin_oversight:true}
const channels={in_app:true,manual_whatsapp:true,manual_call:true,email:false,gmail:false,whatsapp_sync:false,sms:false,telephone_sync:false}
const source={kind:'native',id:ID(100),recipient_id:null}
const clone=value=>JSON.parse(JSON.stringify(value))
const correct=module=>module.quiz.map(question=>question.correctIndex)
const legacyProgress={read_completed:true,best_score:3,last_score:3,last_answers:correct(legacy),attempts:3,complete:true}
let learning,entries,opened,journal,reads,releaseOpen,openGate,refused=0,malformed=0
let totalOpens=0,totalEntries=0,totalLearningSaves=0
function reset(){
 learning={version:7,curriculum_version:catalog.version,selected_track:'buyer',lessons:{[legacy.id]:clone(legacyProgress)},updated_at:'2026-12-15T12:00:00Z'}
 entries=[];opened=false;journal=[];reads=[];openGate=new Promise(resolve=>{releaseOpen=resolve})
}
function summary(){return {id:source.id,participants:[actor,agent],brokerage_subject_id:actor.id,created_at:'2026-12-15T12:00:00Z',last_entry_at:entries.length?'2026-12-15T12:01:00Z':null,last_sequence:entries.length,last_entry_preview:entries.at(-1)?.body ?? null,unread_count:0,is_observer:false,can_send:true,read_only_reason:null,...policy}}
function thread(){return {source,conversation:summary(),items:entries.slice().reverse(),total:entries.length,cursor:null,next_cursor:null,page_size:30,read_only:false,read_only_reason:null,...policy,review_id:null,review_expires_at:null}}
function json(res,status,data){if(res.destroyed)return;res.writeHead(status,{'content-type':'application/json','cache-control':'no-store','pragma':'no-cache'});res.end(JSON.stringify(data))}
async function body(req){let chunks=[],bytes=0;for await(const chunk of req){bytes+=chunk.length;assert(bytes<16000);chunks.push(chunk)}return JSON.parse(Buffer.concat(chunks).toString('utf8'))}
async function api(req,res){
 const u=new URL(req.url,API),p=u.pathname,m=req.method
 assert.equal(req.headers.host,'127.0.0.1:8918');assert.equal(req.headers.authorization,undefined)
 if(req.headers.origin){assert.equal(req.headers.origin,WEB);res.setHeader('access-control-allow-origin',WEB);res.setHeader('access-control-allow-credentials','true')}
 const mutationRoute=p==='/learning/progress'||p==='/messaging/conversations'||p===`/messaging/conversations/${source.id}/entries`
 if(m==='OPTIONS'&&mutationRoute){res.setHeader('access-control-allow-methods','GET,POST,PUT');res.setHeader('access-control-allow-headers','content-type');res.writeHead(204);return res.end()}
 if(m==='GET'){
  assert(reads.length<600);reads.push(p)
  if(p==='/auth/me'){assert.equal(u.search,'');return json(res,200,{...actor,email:'buyer@example.invalid',email_verified:true,status:'active'})}
  if(p==='/messaging/unread'){assert.equal(u.search,'');return json(res,200,{conversations:0,entries:0})}
  if(p==='/messaging/policy'){assert.equal(u.search,'');return json(res,200,{...policy,channels})}
  if(p==='/messaging/recipients'){assert.deepEqual([...u.searchParams.keys()].sort(),['page','q']);assert.equal(u.searchParams.get('q'),'');assert.equal(u.searchParams.get('page'),'1');return json(res,200,{items:recipients,total:25,page:1,page_size:30})}
  if(p==='/messaging/conversations'){assert.deepEqual([...u.searchParams.keys()].sort(),['page','view']);assert.equal(u.searchParams.get('view'),'mine');assert.equal(u.searchParams.get('page'),'1');return json(res,200,{items:opened?[summary()]:[],total:opened?1:0,page:1,page_size:30})}
  if(p===`/messaging/conversations/${source.id}`){assert(opened);assert.equal(u.search,'');return json(res,200,summary())}
  if(p===`/messaging/conversations/${source.id}/entries`){assert(opened);assert.equal(u.search,'');return json(res,200,thread())}
  if(p==='/learning/progress'){assert.equal(u.search,'');return json(res,200,learning)}
 }
 if(m==='POST'&&p==='/messaging/conversations'){
  assert.equal(u.search,'');const value=await body(req)
  assert.deepEqual(Object.keys(value).sort(),['recipient_id','submission_id']);assert.equal(value.recipient_id,agent.id);assert.match(value.submission_id,/^[0-9a-f-]{36}$/)
  assert.equal(journal.filter(row=>row.action==='conversation_opened').length,0)
  journal.push({action:'conversation_opened',recipient_id:value.recipient_id});totalOpens++
  await openGate;opened=true
  return json(res,200,{submission_id:value.submission_id,action:'conversation_opened',target_id:source.id})
 }
 if(m==='POST'&&p===`/messaging/conversations/${source.id}/entries`){
  assert.equal(u.search,'');assert(opened);const value=await body(req)
  assert.deepEqual(Object.keys(value).sort(),['body','kind','submission_id']);assert.equal(value.kind,'message');assert.match(value.submission_id,/^[0-9a-f-]{36}$/)
  assert(['Synthetic in-app message EN','Mensaje sintético dentro del sitio ES'].includes(value.body));assert.equal(entries.length,0)
  entries.push({id:ID(101),sequence:1,kind:'message',body:value.body,author:actor,context_role:null,created_at:'2026-12-15T12:01:00Z',occurred_at:null,reported_direction:null,call_outcome:null,delivery_state:'stored_in_app'})
  journal.push({action:'entry_created',kind:'message'});totalEntries++
  return json(res,200,{submission_id:value.submission_id,action:'entry_created',target_id:ID(101)})
 }
 if(m==='PUT'&&p==='/learning/progress'){
  assert.equal(u.search,'');const value=await body(req)
  assert.deepEqual(Object.keys(value).sort(),['answers','curriculum_version','expected_version','lesson_id','read_completed','selected_track'])
  assert.equal(value.curriculum_version,catalog.version);assert.equal(value.expected_version,learning.version);assert.equal(value.selected_track,'all');assert.equal(value.read_completed,true)
  const module=workshops.find(module=>module.id===value.lesson_id);assert(module);assert.deepEqual(value.answers,correct(module))
  assert(!learning.lessons[module.id]);assert.deepEqual(learning.lessons[legacy.id],legacyProgress)
  learning.lessons[module.id]={read_completed:true,best_score:3,last_score:3,last_answers:value.answers,attempts:1,complete:true};learning.version++;learning.selected_track=value.selected_track;learning.updated_at='2026-12-15T12:02:00Z'
  journal.push({action:'learning_saved',lesson_id:module.id});totalLearningSaves++
  return json(res,200,learning)
 }
 refused++;return json(res,404,{detail:'unexpected_synthetic_route'})
}
async function staticFile(req,res){
 const u=new URL(req.url,WEB),p=decodeURIComponent(u.pathname);assert.equal(req.method,'GET')
 if(p==='/favicon.ico'){res.writeHead(204);return res.end()}
 let target
 if(['/','/inbox','/resources'].includes(p))target=path.join(ROOT,'index.html')
 else if(/^\/assets\/[A-Za-z0-9_.-]+\.(js|css|png|svg|webp|woff2)$/.test(p)&&!u.search)target=ROOT+p
 else{refused++;res.writeHead(404);return res.end()}
 const file=await realpath(target);assert(file.startsWith(ROOT+'/'));assert((await stat(file)).size<=20*1024*1024)
 const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'}[path.extname(file)]
 res.writeHead(200,{'content-type':mime,'cache-control':'no-store'});res.end(await readFile(file))
}
reset()
const servers=[]
for(const [port,handler] of [[8918,api],[4175,staticFile]]){const server=http.createServer((req,res)=>{Promise.resolve(handler(req,res)).catch(error=>{malformed++;process.stderr.write('FIXTURE_CONTRACT '+String(error.message).slice(0,180)+'\n');if(!res.headersSent)json(res,400,{detail:'fixture_contract'});else res.destroy()})});await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));servers.push(server)}
let browser,currentPage,contexts=0,closed=0,unexpected=0,pageErrors=0,externalBlocked=0,stage='launch'
const consoleDiagnostics=[]
const screenshots=[],cases=[]
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const visible=locator=>locator.waitFor({state:'visible',timeout:15000})
async function waitFor(fn,label){const end=Date.now()+15000;while(Date.now()<end){if(fn())return;await new Promise(resolve=>setTimeout(resolve,25))}throw Error(label)}
async function capture(page,language,width,view){
 await page.evaluate(()=>document.fonts.ready)
 const geometry=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth,height:document.documentElement.scrollHeight}))
 assert(geometry.scroll<=width+1 && geometry.height<=16000,`${view}_responsive_geometry`)
 const name=`${language}-${width}-${view}.png`,png=await page.screenshot({fullPage:true,animations:'disabled'})
 assert(png.length>10000 && png.length<=5*1024*1024);await writeFile('/evidence/'+name,png,{flag:'wx',mode:0o600})
 screenshots.push({name,width,height:geometry.height,bytes:png.length,sha256:createHash('sha256').update(png).digest('hex')})
}
try{
 browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']})
 for(const language of ['en','es'])for(const width of [390,1280]){
  reset();stage=language+'-'+width
  const context=await browser.newContext({viewport:{width,height:900},locale:language,serviceWorkers:'block'});contexts++
  await context.addCookies([{name:'ildr_synthetic',value:'owned-buyer-learning-messaging-fixture',domain:'127.0.0.1',path:'/'}])
  await context.addInitScript(language=>{
   localStorage.setItem('ildr_lang',language)
   // The container has no external network; its synthetic loopback API is online.
   // Match the established directory fixture so the real freshness loop performs its reads.
   Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true})
  },language)
  await context.route('**/*',async route=>{
   const request=route.request(),u=new URL(request.url()),m=request.method()
   if(u.origin===WEB&&m==='GET'&&(['/','/inbox','/resources','/favicon.ico'].includes(u.pathname)||/^\/assets\/[A-Za-z0-9_.-]+\.(js|css|png|svg|webp|woff2)$/.test(u.pathname)))return route.continue()
   const allowedGet=['/auth/me','/messaging/policy','/messaging/unread','/messaging/recipients','/messaging/conversations',`/messaging/conversations/${source.id}`,`/messaging/conversations/${source.id}/entries`,'/learning/progress']
   const writeRoutes=['/messaging/conversations',`/messaging/conversations/${source.id}/entries`,'/learning/progress']
   if(u.origin===API&&((m==='GET'&&allowedGet.includes(u.pathname))||(['POST','PUT','OPTIONS'].includes(m)&&writeRoutes.includes(u.pathname))))return route.continue()
   if(m==='GET'&&((u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client')||(u.origin==='https://fonts.googleapis.com'&&u.pathname==='/css2'))){externalBlocked++;return route.abort('blockedbyclient')}
   unexpected++;process.stderr.write(`UNEXPECTED_FIXTURE_REQUEST ${m} ${u.origin}${u.pathname}\n`);return route.abort('blockedbyclient')
  })
  const page=await context.newPage(),ci=copies[language].inbox,cl=copies[language].learning
  currentPage=page
  page.on('pageerror',error=>{pageErrors++;process.stderr.write('PAGE_ERROR '+String(error.message).slice(0,180)+'\n')})
  page.on('console',message=>{if(['error','warning'].includes(message.type())&&consoleDiagnostics.length<6)consoleDiagnostics.push(message.type()+': '+message.text().slice(0,240))})
  stage=`${language}-${width}-inbox-policy`
  await page.goto(WEB+'/inbox',{waitUntil:'domcontentloaded'})
  await visible(button(page,ci.tabs.new));await button(page,ci.tabs.new).click()
  const directory=page.getByRole('heading',{name:ci.new_conversation,exact:true}).locator('..')
  await visible(directory.getByText(agent.display_name,{exact:true}));assert.equal(await directory.locator('li').count(),25)
  assert.equal(journal.length,0)
  const firstRow=directory.locator('li').first(),openButton=firstRow.getByRole('button',{name:ci.select_member,exact:true})
  const rowBox=await firstRow.boundingBox(),buttonBox=await openButton.boundingBox();assert(rowBox&&buttonBox&&buttonBox.y>=rowBox.y&&buttonBox.y+buttonBox.height<=rowBox.y+rowBox.height+1,'action_is_beside_first_member')
  await openButton.click();await waitFor(()=>journal.length===1,'one_click_open_missing')
  assert.deepEqual(journal,[{action:'conversation_opened',recipient_id:agent.id}]);assert.equal(entries.length,0)
  await visible(firstRow.getByRole('button',{name:ci.opening_conversation,exact:true}));assert.equal(await firstRow.getByRole('button',{name:ci.opening_conversation,exact:true}).isDisabled(),true)
  assert.equal(new URL(page.url()).searchParams.has('conversation'),false)
  releaseOpen()
  const composer=page.getByRole('textbox',{name:ci.message_body,exact:true})
  await visible(composer);await waitFor(()=>opened,'open_receipt_missing');await composer.waitFor({state:'visible'})
  await waitFor(()=>reads.some(value=>value===`/messaging/conversations/${source.id}/entries`),'thread_read_missing')
  assert.equal(new URL(page.url()).searchParams.get('conversation'),source.id)
  assert.equal(entries.length,0);assert.equal(journal.length,1)
  await composer.fill(language==='en'?'Synthetic in-app message EN':'Mensaje sintético dentro del sitio ES')
  assert.equal(entries.length,0);assert.equal(journal.length,1)
  await button(page,ci.post_message).click();await waitFor(()=>entries.length===1,'explicit_synthetic_message_missing')
  const sentBody=entries[0].body
  await visible(page.getByText(sentBody,{exact:true}));await waitFor(()=>journal.length===2,'message_receipt_missing')
  await page.reload({waitUntil:'domcontentloaded'});await visible(page.getByText(sentBody,{exact:true}));await visible(page.getByRole('textbox',{name:ci.message_body,exact:true}))
  assert.equal(await page.getByRole('textbox',{name:ci.message_body,exact:true}).inputValue(),'');assert.equal(journal.length,2)
  await capture(page,language,width,'inbox')

  stage=`${language}-${width}-learning-paths`
  await page.goto(WEB+'/resources',{waitUntil:'domcontentloaded'});await visible(page.getByText(cl.progressReady,{exact:false}))
  assert.equal(await page.getByRole('combobox',{name:cl.track,exact:true}).inputValue(),'buyer')
  for(const track of ['realtor','investor','buyer']){
   await page.getByRole('combobox',{name:cl.track,exact:true}).selectOption(track)
   // Course cards prefix their localized title with the current list number.
   for(const module of workshops)await visible(page.getByRole('heading',{level:3}).filter({hasText:module.title[language]}))
  }
  for(const module of workshops){
   stage=`${language}-${width}-${module.id}`
   await page.goto(WEB+'/resources?lesson='+module.id,{waitUntil:'domcontentloaded'});await visible(page.getByText(cl.progressReady,{exact:false}))
   await visible(page.getByRole('heading',{name:module.title[language],exact:true}));await visible(page.getByRole('heading',{name:cl.scenarioTitle,exact:true}))
   const comparison=page.locator('summary').filter({hasText:cl.scenarioModelAnswer}),answer=page.getByText(module.scenario.modelAnswer[language],{exact:true})
   assert.equal(await comparison.count(),1);assert.equal(await answer.isVisible(),false)
   await comparison.focus();await page.keyboard.press('Enter');await visible(answer)
   await comparison.click();assert.equal(await answer.isVisible(),false)
   assert.equal(journal.filter(row=>row.action==='learning_saved').length,workshops.indexOf(module))
   for(let i=0;i<3;i++)await page.getByRole('group',{name:`${i+1}. ${module.quiz[i].question[language]}`,exact:true}).getByRole('radio').nth(module.quiz[i].correctIndex).check()
   await button(page,cl.checkAnswers).click()
   assert.equal(journal.filter(row=>row.action==='learning_saved').length,workshops.indexOf(module))
   await page.getByRole('checkbox',{name:cl.readConfirmation,exact:true}).check()
   await button(page,cl.saveProgress).click();await waitFor(()=>learning.lessons[module.id]?.complete===true,'new_module_save_missing')
   await visible(page.getByText(cl.saved,{exact:true}));assert.deepEqual(learning.lessons[legacy.id],legacyProgress)
   await page.reload({waitUntil:'domcontentloaded'});await visible(page.getByText(cl.progressReady,{exact:false}))
   assert.equal(await page.getByRole('checkbox',{name:cl.readConfirmation,exact:true}).isChecked(),true)
   for(let i=0;i<3;i++)assert.equal(await page.getByRole('group',{name:`${i+1}. ${module.quiz[i].question[language]}`,exact:true}).getByRole('radio').nth(module.quiz[i].correctIndex).isChecked(),true)
   assert.equal(await button(page,cl.saveProgress).isEnabled(),false)
  }
  assert.equal(journal.filter(row=>row.action==='learning_saved').length,6);assert.equal(learning.version,13);assert.deepEqual(learning.lessons[legacy.id],legacyProgress)
  await button(page,cl.section.glossary).click();await page.getByRole('searchbox',{name:cl.searchTerms,exact:true}).fill('regularizacion')
  const term=catalog.glossary.find(term=>term.id==='parcel-regularization');await visible(page.locator('dt').filter({hasText:term.term[language]}))
  await page.goto(WEB+'/resources?lesson=dr-seasonal-rental-lab',{waitUntil:'domcontentloaded'});await visible(page.getByText(cl.progressReady,{exact:false}))
  await page.locator('summary').filter({hasText:cl.scenarioModelAnswer}).click()
  await capture(page,language,width,'learning')
  cases.push({language,width,recipient_count:25,one_click_composer:true,no_entry_before_explicit_submit:true,thread_persisted_on_reload:true,workshops_saved:6,legacy_progress_preserved:true,reflection_keyboard_toggle:true,learning_defaults_preserved:true,glossary_search:true})
  assert.equal(refused,0);assert.equal(malformed,0);assert.equal(unexpected,0);assert.equal(pageErrors,0)
  await context.close();closed++
 }
 assert.equal(contexts,4);assert.equal(closed,4);assert.equal(screenshots.length,8);assert.equal(totalOpens,4);assert.equal(totalEntries,4);assert.equal(totalLearningSaves,24)
 const proof={status:'PASS',source:process.env.GITHUB_SHA,curriculum:catalog.version,compiled_dashboard:true,compiled_index_sha256:createHash('sha256').update(await readFile(ROOT+'/index.html')).digest('hex'),contexts,closed,cases,screenshots,all_six_workshops_per_context:true,synthetic_conversation_opens:totalOpens,synthetic_entries_created:totalEntries,synthetic_learning_saves:totalLearningSaves,unexpected_requests:unexpected,page_errors:pageErrors,fixture_refused:refused,fixture_malformed:malformed,expected_external_requests_blocked:externalBlocked,external_provider_dispatches:0,production_backend_connected:false,real_credentials:false}
 await writeFile('/evidence/buyer-learning-messaging-proof.json',JSON.stringify(proof,null,2)+'\n',{flag:'wx',mode:0o600})
 process.stdout.write(`BUYER_LEARNING_MESSAGING_BROWSER_PASS contexts=4 screenshots=8 workshop_saves=24 in_app_synthetic_entries=4 source=${process.env.GITHUB_SHA}\n`)
}catch(error){
 process.stderr.write(`BUYER_LEARNING_MESSAGING_BROWSER_FAIL stage=${stage} error=${String(error.message).slice(0,260)}\n`)
 if(currentPage&&!currentPage.isClosed()){
  const url=new URL(currentPage.url())
  if(url.origin===WEB){
   const state=await currentPage.evaluate(()=>({online:navigator.onLine,body:document.body.innerText.slice(0,8000)})).catch(()=>({unavailable:true}))
   process.stderr.write('SYNTHETIC_BROWSER_DIAGNOSTIC '+JSON.stringify({path:url.pathname,reads,journal,state,console:consoleDiagnostics}).slice(0,16000)+'\n')
  }
 }
 process.exitCode=1
}
finally{releaseOpen?.();if(browser)await browser.close();for(const server of servers){server.closeAllConnections();await new Promise(resolve=>server.close(resolve))}}
