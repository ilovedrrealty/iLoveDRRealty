import {readFile,writeFile} from 'node:fs/promises'
import {writeSync} from 'node:fs'
import {chromium} from 'playwright-core'
const API='http://127.0.0.1:8918',OFF='http://127.0.0.1:4176',ON='http://127.0.0.1:4177',ID='18e0b859-d0d9-4e38-bbe0-448d332735b2'
const check=(v,reason)=>{if(!v)throw Error(reason)}
const emit=(kind,v)=>writeSync(1,'ASSISTANT_UI_BROWSER_'+kind+' '+JSON.stringify(v)+'\n')
const contexts=[],closed=new Set(),journeys=[],geometries=[],screenshots=[]
let facts,browser,page,stage='source',step='initial',unexpected=0,externalWrites=0,ownedWrites=0,pageErrors=0,blocked=0,tidioReads=0
async function ledger(){const r=await fetch(API+'/__ci/ledger',{headers:{'X-Owned-Fixture':facts.nonce},signal:AbortSignal.timeout(3000)});check(r.status===200,'LEDGER_FAILED');return r.json()}
async function model(value){const r=await fetch(API+'/__ci/control',{method:'POST',headers:{'Content-Type':'application/json','X-Owned-Fixture':facts.nonce},body:JSON.stringify({model_enabled:value}),signal:AbortSignal.timeout(3000)});check(r.status===200,'CONTROL_FAILED')}
async function observe(predicate){for(let i=0;i<80;i++){const row=await ledger();if(predicate(row))return row;await new Promise(r=>setTimeout(r,50))}throw Error('BOUNDED_LEDGER_WAIT')}
async function visible(target){await target.waitFor({state:'visible'});return target}
async function text(value,within=page){return visible(within.getByText(value,{exact:true}).first())}
async function create(locale,width){
 const c=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,timezoneId:'UTC',serviceWorkers:'block'});contexts.push(c);c.setDefaultTimeout(12000);c.setDefaultNavigationTimeout(20000)
 c.on('page',p=>p.on('pageerror',()=>pageErrors++))
 await c.addInitScript(locale=>{if(['http://127.0.0.1:4176','http://127.0.0.1:4177'].includes(location.origin)){localStorage.setItem('ildr_lang',locale);Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true})}},locale)
 await c.route('**/*',async route=>{
  const r=route.request(),u=new URL(r.url()),m=r.method()
  if([API,OFF,ON].includes(u.origin)){
   if(!['GET','HEAD','OPTIONS'].includes(m)){
    const allowed=u.origin===API&&m==='POST'&&['/public/assistant/session','/public/assistant/turn','/public/assistant/contact-review','/public/assistant/contact-confirm'].includes(u.pathname)
    if(!allowed){unexpected++;ownedWrites++;await route.abort('blockedbyclient');return}
   }
   await route.continue();return
  }
  if(m!=='GET'){externalWrites++;unexpected++}
  const tidio=['https://code.tidio.co','http://code.tidio.co'].includes(u.origin)&&u.pathname==='/31bscsjpyxzsm0q0fxc65bs1aba5dsf1.js'&&!u.search&&!u.hash
  if(tidio)tidioReads++
  const known=tidio||u.origin==='https://fonts.googleapis.com'&&u.pathname==='/css2'||u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client'
   ||u.origin==='https://cdnjs.cloudflare.com'&&['/ajax/libs/twemoji/14.0.2/svg/1f1e9-1f1f4.svg','/ajax/libs/twemoji/14.0.2/svg/1f1e6-1f1f7.svg','/ajax/libs/twemoji/14.0.2/svg/1f1fa-1f1f8.svg'].includes(u.pathname)&&!u.search&&!u.hash
   ||u.origin==='https://images.unsplash.com'&&['/photo-1683336474667-420dabe065b5','/photo-1613977257363-707ba9348227','/photo-1560518883-ce09059eeffa'].includes(u.pathname)
  if(!known)unexpected++
  blocked++;await route.abort('blockedbyclient')
 });return c
}
async function decline(copy){const region=page.getByRole('region',{name:copy.heading,exact:true});await visible(region);await region.getByRole('button',{name:copy.decline,exact:true}).click();await region.waitFor({state:'hidden'})}
async function bounds(target,locale,width,kind){const row=await target.evaluate(e=>{const r=e.getBoundingClientRect();return{width:innerWidth,left:r.left,right:r.right,top:r.top,bottom:r.bottom,scroll:document.documentElement.scrollWidth}});check(row.width===width&&row.left>=-1&&row.right<=width+1&&row.top>=-1&&row.bottom<=845&&row.scroll<=width+1,'DIALOG_VIEWPORT_BOUNDS');geometries.push({locale,width,kind,...row})}
async function shot(target,name){check(/^(en|es)-(390|1280)-(answer|uncertain)\.png$/.test(name),'SCREENSHOT_NAME');await target.screenshot({path:'/synthetic-evidence/'+name,animations:'disabled'});screenshots.push(name)}
async function idleWindow(){await new Promise(resolve=>setTimeout(resolve,400))}
async function focused(target){for(let i=0;i<80;i++){if(await target.evaluate(e=>e===document.activeElement))return;await new Promise(resolve=>setTimeout(resolve,50))}throw Error('RECORDED_HEADING_RECEIVES_FOCUS')}
async function existingModalProbe(a){
 // Explicit fixture DOM, not a claim about an existing application modal.
 // It tests the assistant's response to another visible modal in the real DOM.
 await page.evaluate(()=>{
  const modal=document.createElement('div');modal.id='owned-existing-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-label','Owned synthetic existing modal')
  modal.style.cssText='position:fixed;inset:0;z-index:2147483646;background:white;padding:32px;'
  const control=document.createElement('button');control.textContent='Owned modal control';control.style.cssText='padding:16px;';modal.append(control)
  const close=document.createElement('button');close.textContent='Close owned fixture';close.style.cssText='padding:16px;';close.addEventListener('click',()=>modal.remove());modal.append(close);document.body.append(modal)
 })
 await page.getByRole('dialog',{name:a.heading,exact:true}).waitFor({state:'detached'})
 const fixture=page.getByRole('dialog',{name:'Owned synthetic existing modal',exact:true}),button=fixture.getByRole('button',{name:'Owned modal control',exact:true})
 await button.click();check(await button.evaluate(e=>e===document.activeElement),'OTHER_MODAL_KEEPS_ORDINARY_FOCUS')
 await page.keyboard.press('Escape');check(await button.evaluate(e=>e===document.activeElement),'ASSISTANT_DOES_NOT_HIJACK_OTHER_MODAL_ESCAPE')
 await fixture.getByRole('button',{name:'Close owned fixture',exact:true}).click();await fixture.waitFor({state:'detached'})
}
async function contactDraft(a,lead,property){
 const dialog=page.getByRole('dialog',{name:a.contact_heading,exact:true});await visible(dialog)
 await dialog.getByLabel(lead.ph_name,{exact:true}).fill('Synthetic Person');await dialog.getByLabel(lead.ph_email,{exact:true}).fill('synthetic@example.com');await dialog.getByLabel(lead.comments_label,{exact:true}).fill('Private synthetic note')
 const before=await ledger(),consent=dialog.locator('input[type="checkbox"]');check(!await consent.isChecked(),'FORM_CONSENT_UNCHECKED')
 await dialog.getByRole('button',{name:a.prepare,exact:true}).click();await idleWindow();check((await ledger()).calls.review===before.calls.review,'NO_REVIEW_WITHOUT_FORM_CONSENT')
 await consent.check();await dialog.getByRole('button',{name:a.prepare,exact:true}).click();await text(a.review_heading,dialog)
 check((await ledger()).calls.confirm===before.calls.confirm,'REVIEW_DOES_NOT_CONFIRM')
 const confirm=dialog.getByRole('button',{name:a.confirm,exact:true}),approval=dialog.locator('input[type="checkbox"]');check(!await approval.isChecked()&&!await confirm.isEnabled(),'SEPARATE_REVIEW_CONFIRMATION_UNCHECKED')
 await text('Synthetic Person',dialog);await text('synthetic@example.com',dialog);await text('Private synthetic note',dialog)
 if(property)await visible(dialog.getByRole('link',{name:'Synthetic public listing',exact:true}))
 check(!(await dialog.innerText()).includes('v1.'),'TOKEN_NOT_RENDERED')
 await approval.check();await confirm.click();await text(a.unknown,dialog)
 await observe(v=>v.calls.confirm===before.calls.confirm+1);return dialog
}
async function journey(locale,width,copies){
 stage=locale+'_'+width;step='off_actual_compiled_gate'
 const c=await create(locale,width);page=await c.newPage();const a=copies.public_assistant,lead=copies.lead_capture,start=await ledger(),tidioBefore=tidioReads
 await page.goto(OFF+'/buying/',{waitUntil:'domcontentloaded'});await decline(copies.tracking)
 await page.locator('script[src*="code.tidio.co/"]').waitFor({state:'attached'});await observe(()=>tidioReads===tidioBefore+1);check(await page.locator('script[src*="code.tidio.co/"]').count()===1,'OFF_EXACTLY_ONE_TIDIO_SCRIPT')
 check(await page.getByRole('button',{name:a.open,exact:true}).count()===0,'OFF_NO_FIRST_PARTY_WIDGET');check(tidioReads===tidioBefore+1,'OFF_TIDIO_READ_BLOCKED');check((await ledger()).calls.session===start.calls.session,'OFF_NO_ASSISTANT_API')
 step='on_actual_compiled_gate_and_no_auto_popup';await model(false)
 const beforeOnTidio=tidioReads;await page.goto(ON+'/buying/',{waitUntil:'domcontentloaded'});await decline(copies.tracking);await visible(page.getByRole('button',{name:a.open,exact:true}))
 // Negative timer window: deliberately no form/dialog engagement beforehand.
 // This tests absence of the old8-second auto prompt, not page readiness.
 await new Promise(resolve=>setTimeout(resolve,8250))
 check(await page.getByRole('dialog',{name:lead.heading,exact:true}).count()===0,'ON_NO_AUTO_LEAD_POPUP')
 check(await page.locator('script[src*="code.tidio.co/"]').count()===0&&tidioReads===beforeOnTidio,'ON_NO_DUPLICATE_TIDIO')
 step='server_model_disabled';await page.getByRole('button',{name:a.open,exact:true}).click();let panel=page.getByRole('dialog',{name:a.heading,exact:true});await visible(panel)
 await panel.getByLabel(a.question,{exact:true}).fill('Public property facts');await panel.getByRole('button',{name:a.ask,exact:true}).click();await text(a.unavailable,panel)
 check((await ledger()).calls.turn===start.calls.turn,'MODEL_DISABLED_NO_TURN');await visible(panel.getByRole('button',{name:a.contact_request,exact:true}))
 await page.keyboard.press('Escape');await panel.waitFor({state:'detached'});check(await page.getByRole('button',{name:a.open,exact:true}).evaluate(e=>e===document.activeElement),'ESCAPE_RETURNS_FOCUS')
 step='healthy_existing_modal_yield';await model(true);await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('button',{name:a.open,exact:true}).click();panel=page.getByRole('dialog',{name:a.heading,exact:true});await visible(panel);await existingModalProbe(a)
 step='healthy_synthetic_turn_citations_and_keyboard';await page.getByRole('button',{name:a.open,exact:true}).click();panel=page.getByRole('dialog',{name:a.heading,exact:true});await visible(panel)
 const close=panel.getByRole('button',{name:a.close,exact:true}),last=panel.getByRole('link',{name:a.contact_team,exact:true})
 await close.focus();await page.keyboard.press('Shift+Tab');check(await last.evaluate(e=>e===document.activeElement),'FOCUS_TRAP_BACKWARD');await page.keyboard.press('Tab');check(await close.evaluate(e=>e===document.activeElement),'FOCUS_TRAP_FORWARD')
 await panel.getByLabel(a.question,{exact:true}).fill('Public property facts');await panel.getByRole('button',{name:a.ask,exact:true}).click();await text('<b>Owned public answer</b> https://invalid.example/no-link',panel)
 check(await panel.locator('b').count()===0&&await panel.locator('a[href="https://invalid.example/no-link"]').count()===0,'ANSWER_IS_PLAIN_TEXT')
 const citation=panel.getByRole('link',{name:'Synthetic public listing',exact:true});check(await citation.getAttribute('href')==='https://ilovedrrealty.com/listing/'+ID+'/','CANONICAL_PUBLIC_CITATION')
 await text(a.availability_note,panel);await bounds(panel,locale,width,'answer');await shot(panel,locale+'-'+width+'-answer.png')
 step='property_contact_review_unknown_and_same_retry';await panel.getByRole('button',{name:a.ask_property,exact:true}).click();let dialog=await contactDraft(a,lead,true)
 await bounds(dialog,locale,width,'uncertain');await shot(dialog,locale+'-'+width+'-uncertain.png')
 const firstUnknown=await ledger(),retry=dialog.getByRole('button',{name:a.retry_same,exact:true});check(!await retry.isEnabled(),'UNKNOWN_REQUIRES_NEW_EXPLICIT_CHECK')
 await dialog.locator('input[type="checkbox"]').check();await retry.click();await text(a.recorded,dialog);await text(a.delivery_unknown,dialog);await text(a.next_steps,dialog)
 check(await dialog.getByRole('link',{name:a.explore_properties,exact:true}).getAttribute('href')==='/search/','RECORDED_EXPLORE_NEXT_STEP')
 check(await dialog.getByRole('link',{name:a.contact_team,exact:true}).getAttribute('href')==='/contact/','RECORDED_CONTACT_NEXT_STEP')
 await focused(await visible(dialog.getByRole('heading',{level:3,name:a.recorded,exact:true})))
 const recorded=await observe(v=>v.calls.confirm===firstUnknown.calls.confirm+1),hashes=recorded.confirm_digests.slice(-2);check(hashes.length===2&&hashes[0]===hashes[1]&&recorded.records===firstUnknown.records,'EXACT_SAME_COMMAND_NO_DUPLICATE')
 check(await page.evaluate(()=>sessionStorage.getItem('ildr_assistant_contact_pending_v1'))===null,'ONLY_RECEIPT_CLEARS_MARKER')
 await dialog.getByRole('button',{name:lead.close,exact:true}).click()
 step='excluded_signup_route';const beforeExcluded=await ledger();await page.goto(ON+'/signup/',{waitUntil:'domcontentloaded'});await page.locator('#signup-name').waitFor({state:'visible'});check(await page.getByRole('button',{name:a.open,exact:true}).count()===0,'EXCLUDED_ROUTE_NO_WIDGET');await idleWindow();check((await ledger()).calls.session===beforeExcluded.calls.session,'EXCLUDED_ROUTE_NO_ASSISTANT_API')
 step='unknown_after_reload_is_manual_and_never_fallback';await page.goto(ON+'/buying/',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:a.open,exact:true}).click();panel=page.getByRole('dialog',{name:a.heading,exact:true});await panel.getByRole('button',{name:a.contact_request,exact:true}).click();dialog=await contactDraft(a,lead,false)
 check(await page.evaluate(()=>sessionStorage.getItem('ildr_assistant_contact_pending_v1'))==='pending','ONLY_OPAQUE_PENDING_MARKER')
 const unresolved=await ledger();await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('button',{name:a.open,exact:true}).click();panel=page.getByRole('dialog',{name:a.heading,exact:true});await text(a.pending_notice,panel);await panel.getByRole('button',{name:a.review_pending,exact:true}).click()
 dialog=page.getByRole('dialog',{name:a.contact_heading,exact:true});await text(a.manual_recovery,dialog);check(await dialog.locator('form').count()===0,'UNKNOWN_NO_DIRECT_LEAD_FALLBACK')
 await idleWindow();const end=await ledger();check(JSON.stringify(end.calls)===JSON.stringify(unresolved.calls),'RELOAD_NO_SESSION_REVIEW_CONFIRM_OR_RETRY')
 check(end.calls.session-start.calls.session===3&&end.calls.turn-start.calls.turn===1&&end.calls.review-start.calls.review===2&&end.calls.confirm-start.calls.confirm===3&&end.records-start.records===2,'FINITE_JOURNEY_API_COUNTS')
 journeys.push({locale,width,checks:['off_tidio','on_no_tidio','on_no_auto_popup','model_disabled','keyboard_focus','plain_answer','canonical_citation','form_consent','explicit_review_confirmation','same_command_retry','excluded_signup','reload_manual_recovery'],synthetic_existing_modal_probe:true,recorded_next_steps_and_focus:true,session_calls:3,turn_calls:1,review_calls:2,confirm_calls:3,synthetic_records:2})
 await c.close();closed.add(c);page=null;emit('JOURNEY',{locale,width,status:'PASS'})
}
try{
 check(process.platform==='linux'&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='ilovedrrealty/iLoveDRRealty','EXACT_HOSTED_REQUIRED');facts=JSON.parse(await readFile('/browser-run/owned.json','utf8'));check(facts.scope==='owned-public-assistant-integration-20261215','EXACT_SCOPE_REQUIRED')
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
 for(const locale of ['en','es']){const copies=JSON.parse(await readFile('/browser-run/'+locale+'.json','utf8')).landing;for(const width of [390,1280])await journey(locale,width,copies)}
 const final=await ledger();check(final.refused===0&&final.malformed===0&&final.unexpected_writes===0,'CLEAN_FIXTURE_BOUNDARY');check(contexts.length===closed.size&&closed.size===4&&journeys.length===4&&geometries.length===8&&screenshots.length===8,'FINITE_COMPLETE_SCOPE');check(unexpected===0&&externalWrites===0&&ownedWrites===0&&pageErrors===0,'CLEAN_BROWSER_BOUNDARY')
 const result={status:'PASS',frontend:facts.frontend,locales:2,journeys,geometries,screenshots,contexts:contexts.length,closed_contexts:closed.size,unexpected_requests:unexpected,external_writes:externalWrites,unexpected_owned_writes:ownedWrites,page_errors:pageErrors,blocked_external_reads:blocked,blocked_tidio_reads:tidioReads,real_provider_calls:0,native_backend_connected:false,synthetic_api_calls:final.calls,synthetic_records:final.records,controls:final.controls,visual_review_pending:true}
 await writeFile('/synthetic-evidence/review.json',JSON.stringify(result));emit('RESULT',result)
}catch(error){let ui=null,counts=null;try{if(page&&!page.isClosed())ui=await page.evaluate(()=>({path:location.pathname,dialogs:[...document.querySelectorAll('[role="dialog"]')].slice(0,4).map(e=>({label:e.getAttribute('aria-label'),labelledby:e.getAttribute('aria-labelledby')})),forms:document.querySelectorAll('form').length,alerts:document.querySelectorAll('[role="alert"]').length,width:innerWidth,scroll:document.documentElement.scrollWidth}));const v=await ledger();counts={calls:v.calls,records:v.records,refused:v.refused,malformed:v.malformed}}catch{}emit('FAILURE',{stage,step,reason:/^[A-Z_0-9]{1,100}$/.test(error?.message??'')?error.message:error?.name==='TimeoutError'?'BOUNDED_BROWSER_TIMEOUT':'BROWSER_ASSERTION',error_type:error?.name??'Error',action_message:String(error?.message??'').slice(0,3000),ui,counts});process.exitCode=1}
finally{for(const c of contexts)if(!closed.has(c)){await c.close().catch(()=>{});closed.add(c)}if(browser)await browser.close()}
