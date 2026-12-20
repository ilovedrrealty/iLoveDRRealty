// Hosted, synthetic-only UI verification. No production API, credentials or database.
import assert from 'node:assert/strict'
import http from 'node:http'
import path from 'node:path'
import { readFile, writeFile, realpath, stat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { chromium } from '/browser-deps/node_modules/playwright-core/index.mjs'

assert.equal(process.env.GITHUB_ACTIONS, 'true')
assert.equal(process.env.GITHUB_REPOSITORY, 'ilovedrrealty/iLoveDRRealty')
const WEB='http://127.0.0.1:4175', API='http://127.0.0.1:8918', ROOT='/work/apps/dashboard/dist'
const catalog=JSON.parse(await readFile('/work/apps/dashboard/src/data/learningCatalog.json','utf8'))
const copy=Object.fromEntries(await Promise.all(['en','es'].map(async language=>[language,JSON.parse(await readFile('/work/apps/dashboard/src/locale/'+language+'/learning.json','utf8'))])))
const local=(value,language)=>value[language]
const tracks=['realtor','buyer','seller','investor','renter','landlord','property_manager','professional']
assert(catalog.modules.length>=20 && catalog.glossary.length>=100)
assert(catalog.modules.every(m=>m.quiz.length===3 && m.quiz.every(q=>q.options.length>=2 && q.options.length<=4)))
assert(catalog.sources.every(s=>typeof s.title==='string'?s.title.trim().length>0:s.title&&typeof s.title.en==='string'&&s.title.en.trim().length>0&&typeof s.title.es==='string'&&s.title.es.trim().length>0))
const first=catalog.modules.find(m=>m.kind==='course'), second=catalog.modules.find(m=>m.kind==='course' && m.id!==first.id)
assert(first && second)
let record, journal, reads, failGet, failPut, refused=0, malformed=0
const clone=value=>JSON.parse(JSON.stringify(value))
function reset(){record={version:0,curriculum_version:catalog.version,selected_track:'realtor',lessons:{},updated_at:null};journal=[];reads=[];failGet=false;failPut=false}
reset()
const resource={id:'synthetic-training-resource',title:{en:'Synthetic official source',es:'Fuente oficial sintética'},description:{en:'Synthetic preserved public resource.',es:'Recurso público conservado de prueba.'},category:{en:'Training fixture',es:'Prueba de formación'},url:'https://example.com/synthetic-training-resource',enabled:true,access:'public',mode:'link'}
function json(res,status,value){res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(value))}
async function body(req){let data=[],bytes=0;for await(const chunk of req){bytes+=chunk.length;assert(bytes<=16000);data.push(chunk)}return JSON.parse(Buffer.concat(data).toString('utf8'))}
async function api(req,res){
 const url=new URL(req.url,API),p=url.pathname,m=req.method
 assert(!url.search)
 if(req.headers.origin){assert.equal(req.headers.origin,WEB);res.setHeader('access-control-allow-origin',WEB);res.setHeader('access-control-allow-credentials','true')}
 if(m==='OPTIONS' && p==='/learning/progress'){res.setHeader('access-control-allow-methods','GET,PUT');res.setHeader('access-control-allow-headers','content-type');res.writeHead(204);return res.end()}
 if(m==='GET'){
  assert(reads.length<120);reads.push(p)
  if(p==='/auth/me')return json(res,200,{id:'10000000-0000-4000-8000-000000009001',user_code:9001,email:'training@example.com',role:'realtor',display_name:'Synthetic training account'})
  if(p==='/messaging/unread')return json(res,200,{conversations:0,entries:0})
  if(p==='/learning/progress'){if(failGet){failGet=false;return json(res,503,{detail:'synthetic_read_failure'})}return json(res,200,record)}
  if(p==='/site/settings'){assert(!req.headers.cookie);return json(res,200,{settings:{resources:[resource],realtorTools:[]}})}
 }
 if(m==='PUT' && p==='/learning/progress'){
  assert(journal.length<6)
  const value=await body(req)
  assert.deepEqual(Object.keys(value).sort(),['answers','curriculum_version','expected_version','lesson_id','read_completed','selected_track'])
  assert.equal(value.curriculum_version,catalog.version)
  assert(tracks.includes(value.selected_track) || value.selected_track==='all')
  assert.equal(value.expected_version,record.version)
  const module=catalog.modules.find(m=>m.id===value.lesson_id)
  assert(module && [first.id,second.id].includes(module.id))
  assert.equal(typeof value.read_completed,'boolean')
  assert(value.answers===null || Array.isArray(value.answers) && value.answers.length===3 && value.answers.every((a,i)=>Number.isInteger(a)&&a>=0&&a<module.quiz[i].options.length))
  if(failPut){failPut=false;record.version++;record.updated_at='2026-12-13T00:00:01Z';journal.push({status:409,version:value.expected_version,lesson:module.id,read:value.read_completed,answers:value.answers});return json(res,409,{detail:'synthetic_conflict'})}
  const old=record.lessons[module.id] ?? {read_completed:false,best_score:null,last_score:null,last_answers:null,attempts:0,complete:false}
  const score=value.answers===null?null:value.answers.filter((answer,i)=>answer===module.quiz[i].correctIndex).length
  const best=score===null?old.best_score:Math.max(old.best_score??0,score)
  record.lessons[module.id]={read_completed:value.read_completed,best_score:best,last_score:score??old.last_score,last_answers:value.answers??old.last_answers,attempts:old.attempts+(value.answers===null?0:1),complete:value.read_completed&&(best??0)>=2}
  record.version++;record.selected_track=value.selected_track;record.updated_at='2026-12-13T00:00:02Z'
  journal.push({status:200,version:value.expected_version,lesson:module.id,read:value.read_completed,answers:value.answers})
  return json(res,200,record)
 }
 refused++;return json(res,404,{detail:'unexpected_fixture_route'})
}
async function staticFile(req,res){
 const url=new URL(req.url,WEB),p=decodeURIComponent(url.pathname)
 assert.equal(req.method,'GET')
 let target
 if(p==='/resources' || p==='/')target=path.join(ROOT,'index.html')
 else if(p==='/favicon.ico')target=path.join(ROOT,'favicon.ico')
 else if(/^\/assets\/[A-Za-z0-9_.-]+\.(js|css|png|svg|webp|woff2)$/.test(p) && !url.search)target=ROOT+p
 else{refused++;res.writeHead(404);return res.end()}
 const file=await realpath(target);assert(file.startsWith(ROOT+'/'));assert((await stat(file)).size<=20*1024*1024)
 const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2','.ico':'image/x-icon'}[path.extname(file)]
 res.writeHead(200,{'content-type':mime,'cache-control':'no-store'});res.end(await readFile(file))
}
const servers=[]
for(const [port,handler] of [[8918,api],[4175,staticFile]]){const server=http.createServer((req,res)=>{Promise.resolve(handler(req,res)).catch(()=>{malformed++;if(!res.headersSent)json(res,400,{detail:'fixture_contract'});else res.destroy()})});await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));servers.push(server)}
let browser,unexpected=0,pageErrors=0,expectedExternalBlocked=0,contexts=0,closed=0,stage='launch'
const screenshots=[],cases=[],pageErrorDetails=[]
const waitFor=async(fn,label)=>{const until=Date.now()+15000;while(Date.now()<until){if(fn())return;await new Promise(resolve=>setTimeout(resolve,25))}throw Error(label)}
const button=(page,text)=>page.getByRole('button',{name:text,exact:true})
async function visible(locator){await locator.waitFor({state:'visible',timeout:15000})}
async function choose(page,module,answers){for(let i=0;i<module.quiz.length;i++)await page.getByRole('group',{name:(i+1)+'. '+module.quiz[i].question[page.language],exact:true}).getByRole('radio').nth(answers[i]).check()}
function correct(module){return module.quiz.map(q=>q.correctIndex)}
function wrong(module){return module.quiz.map(q=>(q.correctIndex+1)%q.options.length)}
async function readable(page,module,language){await visible(page.getByRole('heading',{name:module.title[language],exact:true}));await visible(page.getByRole('heading',{name:copy[language].practicalChecklist,exact:true}));assert.equal(await page.getByText(module.learningPoints[0][language],{exact:true}).count(),1)}
async function ready(page,language){await visible(page.getByText(copy[language].progressReady,{exact:false}))}
async function checkQuiz(page,module,answers,expectedScore){
 await choose(page,module,answers);await button(page,copy[page.language].checkAnswers).click()
 await visible(page.getByText(copy[page.language].quizScore.replace('{{score}}',String(expectedScore)).replace('{{total}}','3'),{exact:false}))
 for(let i=0;i<module.quiz.length;i++)await visible(page.getByRole('group',{name:(i+1)+'. '+module.quiz[i].question[page.language],exact:true}).getByText(module.quiz[i].explanation[page.language],{exact:true}))
}
try{
 browser=await chromium.launch({headless:true,args:['--disable-dev-shm-usage']})
 for(const language of ['en','es'])for(const width of [390,1280]){
  reset();stage=language+'-'+width
  const context=await browser.newContext({viewport:{width,height:900},locale:language,serviceWorkers:'block'});contexts++
  await context.addCookies([{name:'ildr_synthetic',value:'owned-training-fixture',domain:'127.0.0.1',path:'/'}])
  await context.addInitScript(language=>localStorage.setItem('ildr_lang',language),language)
  await context.route('**/*',async route=>{
   const request=route.request(),u=new URL(request.url()),m=request.method()
   if(u.origin===WEB && m==='GET' && (u.pathname==='/resources'||u.pathname==='/'||u.pathname==='/favicon.ico'||/^\/assets\/[A-Za-z0-9_.-]+\.(js|css|png|svg|webp|woff2)$/.test(u.pathname)))return route.continue()
   if(u.origin===API && ((m==='GET'&&['/auth/me','/messaging/unread','/learning/progress','/site/settings'].includes(u.pathname))||(['PUT','OPTIONS'].includes(m)&&u.pathname==='/learning/progress')))return route.continue()
   if(m==='GET' && ((u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client'&&!u.search)||(u.origin==='https://fonts.googleapis.com'&&u.pathname==='/css2'))){expectedExternalBlocked++;return route.abort('blockedbyclient')}
   unexpected++;return route.abort('blockedbyclient')
  })
  const page=await context.newPage();page.language=language;page.on('pageerror',error=>{pageErrors++;if(pageErrorDetails.length<4)pageErrorDetails.push({name:String(error.name??'Error').slice(0,64),message:String(error.message??'').slice(0,180)})})
  const c=copy[language]
  await page.goto(WEB+'/resources',{waitUntil:'domcontentloaded'});await ready(page,language)
  assert.equal(await page.getByLabel(c.track,{exact:true}).inputValue(),'realtor')
  assert.equal(reads.filter(p=>p==='/site/settings').length,0)
  // All eight user paths expose their actual role guide without changing account role.
  for(const track of tracks){
   await page.getByLabel(c.track,{exact:true}).selectOption(track)
   const guide=catalog.modules.find(m=>m.kind==='guide'&&m.roles.includes(track));assert(guide)
   await visible(page.getByRole('heading').filter({hasText:guide.title[language]}).first())
   assert.equal(await page.getByRole('article').count(),catalog.modules.filter(m=>m.roles.includes(track)||m.roles.includes('all')).length)
  }
  await page.getByLabel(c.track,{exact:true}).selectOption('realtor')
  await button(page,c.startClass+' →').first().click();await readable(page,first,language)
  // Source links exist, remain external noopener references and are never opened.
  for(const id of first.sourceIds){const source=catalog.sources.find(s=>s.id===id);assert(source);const label=typeof source.title==='string'?source.title:local(source.title,language);assert.equal(await page.getByRole('link',{name:label,exact:true}).getAttribute('href'),source.url)}
  assert.equal(journal.length,0)
  await checkQuiz(page,first,wrong(first),0);assert.equal(journal.length,0)
  await checkQuiz(page,first,correct(first),3);assert.equal(journal.length,0)
  await page.getByRole('checkbox',{name:c.readConfirmation,exact:true}).check();assert.equal(journal.length,0)
  await button(page,c.saveProgress).click();await waitFor(()=>journal.length===1,'explicit_save_missing')
  assert.deepEqual(journal[0],{status:200,version:0,lesson:first.id,read:true,answers:correct(first)})
  await visible(page.getByText(c.saved,{exact:true}));assert.equal(record.lessons[first.id].complete,true)
  await page.reload({waitUntil:'domcontentloaded'});await ready(page,language);await readable(page,first,language)
  assert.equal(await page.getByRole('checkbox',{name:c.readConfirmation,exact:true}).isChecked(),true)
  for(let i=0;i<3;i++)assert.equal(await page.getByRole('group',{name:(i+1)+'. '+first.quiz[i].question[language],exact:true}).getByRole('radio').nth(first.quiz[i].correctIndex).isChecked(),true)
  assert.equal(await button(page,c.saveProgress).isEnabled(),false)
  // 409 retains dirty choices and requires a new GET/version before another PUT.
  const changed=correct(first);changed[0]=wrong(first)[0];await checkQuiz(page,first,changed,2)
  failPut=true;await button(page,c.saveProgress).click();await visible(page.getByText(c.conflict,{exact:true}))
  assert.equal(journal.length,2);assert.equal(journal[1].status,409)
  assert.equal(await button(page,c.saveProgress).isEnabled(),false)
  assert.equal(await page.getByRole('group',{name:'1. '+first.quiz[0].question[language],exact:true}).getByRole('radio').nth(changed[0]).isChecked(),true)
  await button(page,c.reloadProgress).click();await ready(page,language)
  assert.equal(await page.getByRole('group',{name:'1. '+first.quiz[0].question[language],exact:true}).getByRole('radio').nth(changed[0]).isChecked(),true)
  await button(page,c.saveProgress).click();await waitFor(()=>journal.length===3,'fresh_version_save_missing')
  assert.equal(journal[2].version,2);assert.equal(journal[2].status,200);await visible(page.getByText(c.saved,{exact:true}))
  // A failed initial progress GET leaves lessons/quiz usable but prevents writes until reload.
  failGet=true;await page.goto(WEB+'/resources?lesson='+second.id,{waitUntil:'domcontentloaded'})
  await readable(page,second,language);await visible(page.getByText(c.progressError,{exact:true}))
  await checkQuiz(page,second,correct(second),3);await page.getByRole('checkbox',{name:c.readConfirmation,exact:true}).check()
  assert.equal(await button(page,c.saveProgress).isEnabled(),false);assert.equal(journal.length,3)
  await button(page,c.reloadProgress).click();await ready(page,language)
  assert.equal(await page.getByRole('checkbox',{name:c.readConfirmation,exact:true}).isChecked(),true)
  for(let i=0;i<3;i++)assert.equal(await page.getByRole('group',{name:(i+1)+'. '+second.quiz[i].question[language],exact:true}).getByRole('radio').nth(second.quiz[i].correctIndex).isChecked(),true)
  await button(page,c.saveProgress).click();await waitFor(()=>journal.length===4,'recovered_get_save_missing')
  assert.equal(journal[3].version,3);assert.deepEqual(journal[3].answers,correct(second));await visible(page.getByText(c.saved,{exact:true}))
  assert.deepEqual(journal,[
   {status:200,version:0,lesson:first.id,read:true,answers:correct(first)},
   {status:409,version:1,lesson:first.id,read:true,answers:changed},
   {status:200,version:2,lesson:first.id,read:true,answers:changed},
   {status:200,version:3,lesson:second.id,read:true,answers:correct(second)},
  ])
  assert.equal(record.version,4);assert.deepEqual(Object.keys(record.lessons).sort(),[first.id,second.id].sort())
  // Glossary searches match either language, ignore accents, and combine with category.
  await button(page,c.section.glossary).click()
  await page.getByLabel(c.searchTerms,{exact:true}).fill('certificacion')
  const cert=catalog.glossary.find(t=>t.id==='legal-status-certificate');assert(cert)
  await visible(page.locator('dt').filter({hasText:cert.term[language]}))
  await page.getByLabel(c.searchTerms,{exact:true}).fill('mortgage')
  const mortgage=catalog.glossary.find(t=>t.id==='mortgage');await visible(page.locator('dt').filter({hasText:mortgage.term[language]}))
  await page.getByLabel(c.category,{exact:true}).selectOption('money');await visible(page.getByText(c.noTerms,{exact:true}))
  await page.getByLabel(c.searchTerms,{exact:true}).fill('');await page.getByLabel(c.category,{exact:true}).selectOption('')
  assert.equal(await page.locator('dt').count(),24);await button(page,c.loadMore).click();assert.equal(await page.locator('dt').count(),48)
  assert.equal(reads.filter(p=>p==='/site/settings').length,0)
  await button(page,c.section.library).click();await visible(page.getByRole('link',{name:new RegExp(resource.title[language])}))
  assert(reads.filter(p=>p==='/site/settings').length>=1)
  await button(page,c.section.progress).click();await visible(page.getByRole('heading',{name:c.myLearning,exact:true}))
  const completeText=c.completedCount.replace('{{complete}}','2').replace('{{total}}',String(catalog.modules.length))
  await visible(page.getByText(completeText,{exact:true}))
  const bestText=c.bestScore.replace('{{score}}','3').replace('{{total}}','3')
  for(const module of [first,second]){
   await visible(page.getByRole('heading',{name:module.title[language],exact:true}))
   const row=page.locator('li').filter({hasText:module.title[language]})
   assert.equal(await row.count(),1);assert((await row.innerText()).includes(c.complete));assert((await row.innerText()).includes(bestText))
  }
  assert.equal(journal.length,4)
  // Return to the persisted second lesson, review, then capture one actual layout per context.
  await button(page,c.section.courses).click()
  await page.goto(WEB+'/resources?lesson='+second.id,{waitUntil:'domcontentloaded'});await ready(page,language);await readable(page,second,language)
  await button(page,c.checkAnswers).click();await visible(page.getByText(c.quizScore.replace('{{score}}','3').replace('{{total}}','3')+' '+c.practicePassed,{exact:true}))
  assert.equal(await page.getByRole('checkbox',{name:c.readConfirmation,exact:true}).isChecked(),true)
  assert.equal(await button(page,c.saveProgress).isEnabled(),false)
  await page.evaluate(()=>document.fonts.ready)
  const geometry=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth,height:document.documentElement.scrollHeight}))
  assert(geometry.scroll<=width+1 && geometry.height<=14000,'responsive_geometry')
  const name=language+'-'+width+'-learning.png',png=await page.screenshot({fullPage:true,animations:'disabled'})
  assert(png.length>10000 && png.length<=5*1024*1024);await writeFile('/evidence/'+name,png,{flag:'wx',mode:0o600})
  screenshots.push({name,bytes:png.length,sha256:createHash('sha256').update(png).digest('hex'),width,height:geometry.height})
  cases.push({language,width,role:'realtor',tracks:8,explicit_successful_saves:3,conflicts:1,versions:journal.map(item=>item.version),final_version:record.version,read_failure_recovered:true,dirty_practice_preserved:true,glossary_bilingual_accent_category:true,library_lazy:true,my_learning_two_completions:true,persisted_completion:true})
  assert.equal(refused,0);assert.equal(malformed,0);assert.equal(unexpected,0);assert.equal(pageErrors,0)
  await context.close();closed++
 }
 assert.equal(cases.length,4);assert.equal(screenshots.length,4);assert.equal(closed,4)
 const proof={status:'PASS',source:process.env.GITHUB_SHA,curriculum:catalog.version,modules:catalog.modules.length,terms:catalog.glossary.length,contexts,closed,cases,screenshots,unexpected_requests:unexpected,page_errors:pageErrors,fixture_refused:refused,fixture_malformed:malformed,expected_external_requests_blocked:expectedExternalBlocked,external_provider_dispatches:0,production_backend_connected:false,real_credentials:false}
 await writeFile('/evidence/learning-proof.json',JSON.stringify(proof,null,2)+'\n',{flag:'wx',mode:0o600})
 console.log('LEARNING_CENTER_BROWSER_PASS '+JSON.stringify(proof))
}catch(error){console.error('LEARNING_CENTER_BROWSER_FAIL '+JSON.stringify({stage,reason:String(error?.message??'failed').slice(0,180),contexts,closed,unexpected,pageErrors,pageErrorDetails,refused,malformed}));process.exitCode=1}
finally{if(browser)await browser.close();for(const server of servers)await new Promise(resolve=>server.close(resolve))}
