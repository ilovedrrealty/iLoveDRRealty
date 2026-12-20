import {readFile,writeFile} from 'node:fs/promises'
import {writeSync} from 'node:fs'
import {chromium} from 'playwright-core'
const API='http://127.0.0.1:8918',OFF='http://127.0.0.1:4176',ON='http://127.0.0.1:4177'
const check=(value,reason)=>{if(!value)throw Error(reason)}
const emit=(kind,value)=>writeSync(1,'NEWSLETTER_UI_BROWSER_'+kind+' '+JSON.stringify(value)+'\n')
const contexts=[],closed=new Set(),privatePages=new WeakSet(),journeys=[],geometries=[],screenshots=[],samples=[],errors=[]
let facts,browser,page,stage='source',step='initial',images,openedPages=0,closedPages=0,unexpected=0,externalWrites=0,ownedWrites=0,pageErrors=0,blocked=0,externalNavigations=0,tidioReads=0,privateExternal=0,privateReads=0
function sample(request,url){if(samples.length<8)samples.push({origin:url.origin.slice(0,160),path:url.pathname.slice(0,160),method:request.method(),resource:request.resourceType(),navigation:request.isNavigationRequest()})}
function pageError(error){pageErrors++;if(errors.length<4)errors.push({name:String(error?.name??'Error').replace(/[^a-z_]/gi,'').slice(0,40),message:String(error?.message??'').split('\n')[0].replace(/https?:\/\/[^\s"'<>]+/g,'[url]').replace(/[^\s@]+@[^\s@]+/g,'[email]').replace(/[\x00-\x1f\x7f-\x9f]/g,' ').slice(0,240)})}
function boundary(){return{unexpected_requests:unexpected,external_writes:externalWrites,unexpected_owned_writes:ownedWrites,page_errors:pageErrors,external_navigations:externalNavigations,blocked_external_reads:blocked,blocked_exact_tidio_reads:tidioReads,private_external_attempts:privateExternal,private_api_reads:privateReads,samples,page_error_samples:errors}}
async function ledger(){const response=await fetch(API+'/__ci/ledger',{headers:{'X-Owned-Fixture':facts.nonce},signal:AbortSignal.timeout(3000)});check(response.status===200,'LEDGER_FAILED');return response.json()}
async function create(locale,width){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,timezoneId:'UTC',serviceWorkers:'block'})
 contexts.push(context);context.setDefaultTimeout(12000);context.setDefaultNavigationTimeout(20000)
 context.on('page',p=>p.on('pageerror',pageError))
 await context.addInitScript(locale=>{if(['http://127.0.0.1:4176','http://127.0.0.1:4177'].includes(location.origin))localStorage.setItem('ildr_lang',locale)},locale)
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url()),method=request.method()
  let isPrivate=false;try{isPrivate=privatePages.has(request.frame().page())}catch{}
  if([API,OFF,ON].includes(url.origin)){
   if(isPrivate&&url.origin===API&&['GET','HEAD'].includes(method))privateReads++
   const write=!['GET','HEAD','OPTIONS'].includes(method)
   if(write&&!(url.origin===API&&method==='POST'&&['/newsletter/subscribe','/newsletter/confirm','/newsletter/unsubscribe'].includes(url.pathname)&&!url.search)){
    ownedWrites++;unexpected++;sample(request,url);await route.abort('blockedbyclient');return
   }
   await route.continue();return
  }
  if(isPrivate)privateExternal++
  if(request.isNavigationRequest()){externalNavigations++;unexpected++}
  if(method!=='GET'){externalWrites++;unexpected++}
  const tidio=method==='GET'&&['https://code.tidio.co','http://code.tidio.co'].includes(url.origin)&&url.pathname==='/31bscsjpyxzsm0q0fxc65bs1aba5dsf1.js'&&!url.search&&!url.hash
  if(tidio)tidioReads++
  const known=tidio||url.origin==='https://fonts.googleapis.com'&&url.pathname==='/css2'
   ||url.origin==='https://accounts.google.com'&&url.pathname==='/gsi/client'
   ||url.origin==='https://cdnjs.cloudflare.com'&&['/ajax/libs/twemoji/14.0.2/svg/1f1e9-1f1f4.svg','/ajax/libs/twemoji/14.0.2/svg/1f1e6-1f1f7.svg','/ajax/libs/twemoji/14.0.2/svg/1f1fa-1f1f8.svg'].includes(url.pathname)&&!url.search&&!url.hash
   ||url.origin==='https://images.unsplash.com'&&images.has(url.pathname)
  if(!known)unexpected++
  if(!known||request.isNavigationRequest()||method!=='GET')sample(request,url)
  blocked++;await route.abort('blockedbyclient')
 })
 return context
}
async function newPage(context,isPrivate=false){const p=await context.newPage();openedPages++;if(isPrivate)privatePages.add(p);return p}
async function closePage(p){await p.close();closedPages++}
async function hydratedBlog(p,locale,copies){
 const region=p.getByRole('region',{name:copies.tracking.heading,exact:true});await region.waitFor({state:'visible'})
 await region.getByRole('button',{name:copies.tracking.decline,exact:true}).click();await region.waitFor({state:'hidden'})
 await p.getByRole('heading',{name:locale==='en'?'OWNED property updates':'OWNED Novedades de propiedades',exact:true}).waitFor({state:'visible'})
}
async function language(p,from,to,width,copies){
 if(width===390)await p.getByRole('button',{name:copies[from].common.nav.open_menu,exact:true}).click()
 await p.getByRole('button',{name:to.toUpperCase(),exact:true}).filter({visible:true}).click()
 await p.getByRole('heading',{name:to==='en'?'OWNED property updates':'OWNED Novedades de propiedades',exact:true}).waitFor({state:'visible'})
 if(width===390)await p.getByRole('button',{name:copies[to].common.nav.close_menu,exact:true}).click()
}
async function geometry(p,container,control,locale,width,kind){
 await container.scrollIntoViewIfNeeded()
 const row=await container.evaluate(element=>{const b=element.getBoundingClientRect();return{left:b.left,right:b.right,height:b.height,width:innerWidth,scroll:document.documentElement.scrollWidth}})
 const height=await control.evaluate(element=>element.getBoundingClientRect().height)
 check(row.width===width&&row.left>=-1&&row.right<=width+1&&row.scroll<=width+1&&row.height>0&&row.height<=1400&&height>=44,'BOUNDED_CONTROL_AND_CONTAINER')
 geometries.push({locale,width,kind,...row,control_height:height})
}
async function crop(container,filename){
 const box=await container.boundingBox();check(box&&box.width>0&&box.width<=1280&&box.height>0&&box.height<=1400&&box.width*box.height<=2000000,'BOUNDED_CROP')
 const raw=await container.screenshot({path:'/synthetic-evidence/'+filename,animations:'disabled'})
 check(raw.length>24&&raw.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),'REAL_PNG_REQUIRED')
 screenshots.push({file:filename,width:raw.readUInt32BE(16),height:raw.readUInt32BE(20),bytes:raw.length})
}
async function scrubbed(p,tokens){
 check(new URL(p.url()).pathname==='/newsletter/'&&!new URL(p.url()).hash&&!new URL(p.url()).search,'CAPABILITY_AND_QUERY_SCRUBBED')
 const values=await p.evaluate(()=>({html:document.documentElement.outerHTML,storage:JSON.stringify({local:{...localStorage},session:{...sessionStorage}}),cookie:document.cookie}))
 for(const token of tokens)for(const value of Object.values(values))check(!value.includes(token),'NO_CAPABILITY_IN_DOM_STORAGE_COOKIE')
}
async function enterLink(p,fragment){await p.goto(ON+'/newsletter/'+fragment,{waitUntil:'domcontentloaded'});await p.waitForURL(url=>url.pathname==='/newsletter/'&&!url.search&&!url.hash)}
async function journey(locale,width,copies){
 stage=locale+'_'+width;const context=await create(locale,width),copy=copies[locale],other=locale==='en'?'es':'en',n=copy.blog.newsletter
 const start=await ledger();page=await newPage(context)
 step='off_compiled_blog';await page.goto(OFF+'/blog/',{waitUntil:'domcontentloaded'});await hydratedBlog(page,locale,copy)
 await page.getByText(n.unavailable,{exact:true}).waitFor({state:'visible'})
 check(await page.locator('form input[type="email"]').count()===0,'OFF_NO_SUBSCRIBE_FORM')
 check(await page.getByRole('link',{name:n.contact,exact:true}).count()>=1,'OFF_CONTACT_LINK')
 check((await ledger()).calls.subscribe===start.calls.subscribe,'OFF_NO_SUBSCRIBE_POST')
 step='normal_contact_preservation';await page.goto(OFF+'/contact/',{waitUntil:'domcontentloaded'})
 const name=page.getByPlaceholder(copy.contact.form.name_placeholder,{exact:true});await name.fill('Synthetic newsletter visitor')
 const contactForm=page.getByRole('heading',{name:copy.contact.form.heading,exact:true}).locator('..');await contactForm.locator('textarea').fill('Synthetic contact draft; do not submit.')
 check(!(await contactForm.locator('input[type="checkbox"]').isChecked()),'CONTACT_CONSENT_REMAINS_UNCHECKED')
 for(const [label,prefix] of [['whatsapp','https://wa.me/18096108094'],['call','tel:+18096108094'],['directions','https://www.google.com/maps/search/']]){
  const link=page.getByRole('link',{name:new RegExp('^'+copy.contact.actions[label].action.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+' · ')})
  check((await link.getAttribute('href')).startsWith(prefix),'CONTACT_DESTINATION_PRESERVED')
 }
 await page.locator('script[src*="code.tidio.co/"]').waitFor({state:'attached'});check(await page.locator('script[src*="code.tidio.co/"]').count()===1&&await page.locator('#public-assistant-panel').count()===0&&await page.getByRole('button',{name:copy.public_assistant.open,exact:true}).count()===0,'NORMAL_TIDIO_ASSISTANT_OFF')
 step='on_signup_canonical_unchecked';await page.goto(ON+'/blog/',{waitUntil:'domcontentloaded'});await hydratedBlog(page,locale,copy)
 const emailLabel=locale==='en'?'OWNED email address':'OWNED Correo electrónico'
 await page.getByLabel(emailLabel,{exact:true}).waitFor({state:'visible'})
 const form=page.locator('form').filter({has:page.locator('input[name="email"][maxlength="254"]')}),email=form.locator('input[type="email"]'),consent=form.locator('input[type="checkbox"]'),submit=form.locator('button[type="submit"]')
 check(await form.count()===1,'ONE_ACTUAL_NEWSLETTER_FORM')
 const canonical=n.consent;check(!(await consent.isChecked())&&await submit.isDisabled(),'EXPLICIT_UNCHECKED_WEEKLY_CONSENT')
 check((await form.innerText()).includes(canonical)&&!(await form.innerText()).includes('STALE_'),'CANONICAL_CONSENT_DESPITE_CMS_OVERRIDE')
 await geometry(page,form,submit,locale,width,'signup_initial')
 await email.fill(locale+'-'+width+'@example.invalid');await consent.check();step='subscribe_lost_receipt';await submit.click()
 await form.getByRole('alert').filter({hasText:n.signup_status.unavailable}).waitFor({state:'visible'})
 check(await email.isDisabled()&&await consent.isDisabled()&&await consent.isChecked()&&await email.inputValue()===locale+'-'+width+'@example.invalid','UNKNOWN_PRESERVES_ORIGINAL_BODY')
 await geometry(page,form,submit,locale,width,'signup_unknown')
 let current=await ledger();check(current.calls.subscribe===start.calls.subscribe+1,'UNKNOWN_NO_AUTOMATIC_REPOST')
 step='locale_change_keeps_original_consent_and_attempt';await language(page,locale,other,width,copies)
 const frozenConsent=page.locator('form label[lang="'+locale+'"]');check(await frozenConsent.innerText()===canonical,'ORIGINAL_CONSENT_LANGUAGE_RETAINED')
 check((await ledger()).calls.subscribe===current.calls.subscribe,'LOCALE_CHANGE_NO_POST')
 step='explicit_same_request_retry_while_other_locale';await page.getByRole('button',{name:copies[other].blog.newsletter.retry,exact:true}).click()
 await form.getByRole('status').filter({hasText:copies[other].blog.newsletter.signup_status.accepted}).waitFor({state:'visible'})
 check(await email.inputValue()===''&&!(await consent.isChecked())&&!(await form.innerText()).includes('STALE_'),'UNIFORM_RECORDED_RECEIPT_AND_CLEAR')
 current=await ledger();check(current.calls.subscribe===start.calls.subscribe+2&&current.subscribe_digests.at(-1)===current.subscribe_digests.at(-2)&&current.subscribe_locales.slice(-2).every(v=>v===locale),'FROZEN_BODY_SAME_LOCALE_ON_EXPLICIT_RETRY')
 await language(page,other,locale,width,copies);await form.getByRole('status').filter({hasText:n.signup_status.accepted}).waitFor({state:'visible'})
 await geometry(page,form,submit,locale,width,'signup_recorded');if(width===390)await crop(form,locale+'-390-signup.png')
 check(await page.locator('script[src*="code.tidio.co/"]').count()===1&&await page.locator('#public-assistant-panel').count()===0&&await page.getByRole('button',{name:copy.public_assistant.open,exact:true}).count()===0,'ON_INTAKE_STILL_PRESERVES_TIDIO_ASSISTANT_OFF')
 await closePage(page);page=await newPage(context,true)
 step='private_invalid_scrub_no_auto_post';const row=['en-390','en-1280','es-390','es-1280'].indexOf(locale+'-'+width)+1,id='10000000-0000-4000-8000-'+String(row).padStart(12,'0'),confirm=id+'.'+'a'.repeat(64),stop=id+'.'+'b'.repeat(64)
 await page.goto(OFF+'/newsletter/?source=synthetic#confirm=malformed',{waitUntil:'domcontentloaded'});await page.waitForURL(url=>url.pathname==='/newsletter/'&&!url.search&&!url.hash)
 await page.getByRole('button',{name:locale==='en'?'English':'Español',exact:true}).click()
 await page.getByText(n.manage.invalid,{exact:true}).waitFor({state:'visible'});await scrubbed(page,[confirm,stop])
 await page.goto(OFF+'/newsletter/#confirm='+confirm,{waitUntil:'domcontentloaded'});await page.waitForURL(url=>url.pathname==='/newsletter/'&&!url.search&&!url.hash)
 await page.getByText(canonical,{exact:true}).waitFor({state:'visible'});await scrubbed(page,[confirm,stop])
 check(await page.getByRole('button',{name:n.manage.confirm_button,exact:true}).isEnabled(),'OFF_INTAKE_STILL_ALLOWS_EXPLICIT_PREFERENCES')
 await enterLink(page,'#confirm='+confirm+'&unsubscribe='+stop);await page.getByText(n.manage.invalid,{exact:true}).waitFor({state:'visible'});await scrubbed(page,[confirm,stop])
 const beforeActions=await ledger();check(beforeActions.calls.confirm===start.calls.confirm&&beforeActions.calls.unsubscribe===start.calls.unsubscribe,'GET_INVALID_LINK_NO_POST')
 step='private_confirm_get_and_prefetch_noop';await enterLink(page,'?source=synthetic#confirm='+confirm)
 await page.getByText(canonical,{exact:true}).waitFor({state:'visible'})
 const prefetched=await fetch(ON+'/newsletter/',{method:'HEAD',headers:{Purpose:'prefetch'},signal:AbortSignal.timeout(3000)});check(prefetched.status===200,'ACTION_PREFETCH_GET_AVAILABLE')
 check((await ledger()).calls.confirm===start.calls.confirm,'GET_PREFETCH_VALID_LINK_NO_POST')
 await scrubbed(page,[confirm,stop]);check(await page.locator('script[src*="code.tidio.co/"],script[src*="accounts.google.com"],nav,[aria-modal="true"]').count()===0,'PRIVATE_NO_OPTIONAL_PROVIDER_OR_PROMPT')
 const card=page.locator('main > div'),confirmButton=page.getByRole('button',{name:n.manage.confirm_button,exact:true})
 step='private_confirm_unknown';await confirmButton.click();await page.getByRole('alert').filter({hasText:n.manage.unavailable}).waitFor({state:'visible'})
 check(await confirmButton.isEnabled()&&(await card.innerText()).includes(canonical),'ACTION_UNKNOWN_RETAINS_REFERENCE_AND_PURPOSE')
 await geometry(page,card,confirmButton,locale,width,'preferences_unknown');if(width===1280)await crop(card,locale+'-1280-preferences.png')
 step='private_explicit_retry_and_repeated_confirm';await confirmButton.click();await page.getByRole('status').filter({hasText:n.manage.subscribed}).waitFor({state:'visible'})
 await enterLink(page,'#confirm='+confirm);await page.getByText(canonical,{exact:true}).waitFor({state:'visible'});check((await ledger()).calls.confirm===start.calls.confirm+2,'REPEATED_GET_NO_CONFIRM')
 await page.getByRole('button',{name:n.manage.confirm_button,exact:true}).click();await page.getByRole('status').filter({hasText:n.manage.subscribed}).waitFor({state:'visible'})
 step='second_link_while_old_confirmation_inflight';await enterLink(page,'#confirm='+confirm);await page.getByText(canonical,{exact:true}).waitFor({state:'visible'})
 let release,requested;const held=new Promise(resolve=>{release=resolve}),seen=new Promise(resolve=>{requested=resolve})
 const handler=async route=>{const response=await route.fetch();requested();await held;await route.fulfill({response})}
 await page.route(API+'/newsletter/confirm',handler)
 try{
  await page.getByRole('button',{name:n.manage.confirm_button,exact:true}).click();await Promise.race([seen,new Promise((_,reject)=>setTimeout(()=>reject(Error('HELD_OWNED_RESPONSE_NOT_SEEN')),12000))])
  await enterLink(page,'#unsubscribe='+stop);await page.getByText(n.manage.unsubscribe_note,{exact:true}).waitFor({state:'visible'});await scrubbed(page,[confirm,stop])
  check(await page.getByRole('button',{name:n.manage.working,exact:true}).isDisabled(),'SECOND_LINK_WAITING_WITHOUT_DUPLICATE_DISPATCH')
  release();await page.getByRole('button',{name:n.manage.unsubscribe_button,exact:true}).waitFor({state:'visible'})
  check(await page.getByText(n.manage.subscribed,{exact:true}).count()===0,'STALE_CONFIRM_RESULT_CANNOT_OVERWRITE_NEW_STOP')
 }finally{release();await page.unroute(API+'/newsletter/confirm',handler)}
 step='explicit_stop_and_repeat';const stopButton=page.getByRole('button',{name:n.manage.unsubscribe_button,exact:true});await geometry(page,card,stopButton,locale,width,'preferences_stop')
 await stopButton.click();await page.getByRole('status').filter({hasText:n.manage.unsubscribed}).waitFor({state:'visible'})
 await enterLink(page,'#unsubscribe='+stop);await page.getByRole('button',{name:n.manage.unsubscribe_button,exact:true}).click();await page.getByRole('status').filter({hasText:n.manage.unsubscribed}).waitFor({state:'visible'})
 step='old_confirm_after_stop_invalid';await enterLink(page,'#confirm='+confirm);await page.getByRole('button',{name:n.manage.confirm_button,exact:true}).click();await page.getByRole('alert').filter({hasText:n.manage.invalid}).waitFor({state:'visible'});await scrubbed(page,[confirm,stop])
 const end=await ledger();check(end.calls.subscribe-start.calls.subscribe===2&&end.calls.confirm-start.calls.confirm===5&&end.calls.unsubscribe-start.calls.unsubscribe===2,'EXACT_EXPLICIT_ACTION_COUNTS')
 check(end.refused===0&&end.malformed===0&&end.unexpected_writes===0&&privateExternal===0&&privateReads===0,'PRIVATE_AND_FIXTURE_BOUNDARY')
 journeys.push({locale,width,checks:['compiled_off_no_intake','normal_contact_tidio_assistant_off','canonical_unchecked_weekly_consent_with_cms_override','original_body_locale_unknown_retry','uniform_recorded_receipt','invalid_link_scrub','off_intake_explicit_preferences_available','get_prefetch_noop','explicit_confirm_unknown_retry','repeated_confirm','second_link_generation_guard','explicit_repeat_stop','stopped_confirm_invalid','no_capability_dom_storage_cookie','private_no_optional_providers'],subscribe_calls:2,confirm_calls:5,unsubscribe_calls:2,contact_form_submissions:0,private_optional_provider_attempts:0,canonical_override_isolation:true,original_attempt_retained:true})
 await closePage(page);page=null;await context.close();closed.add(context);emit('JOURNEY',{locale,width,status:'PASS'})
}
try{
 check(process.platform==='linux'&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='ilovedrrealty/iLoveDRRealty','EXACT_HOSTED_REQUIRED')
 facts=JSON.parse(await readFile('/browser-run/owned.json','utf8'));check(facts.scope==='owned-newsletter-lifecycle-port-20261215'&&/^[a-f0-9]{40}$/.test(facts.frontend),'EXACT_SCOPE_REQUIRED')
 images=new Set(JSON.parse(await readFile('/browser-run/image-paths.json','utf8')))
 const copies={};for(const locale of ['en','es'])copies[locale]=JSON.parse(await readFile('/browser-run/'+locale+'.json','utf8')).landing
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
 for(const locale of ['en','es'])for(const width of [390,1280])await journey(locale,width,copies)
 const final=await ledger();check(final.refused===0&&final.malformed===0&&final.unexpected_writes===0&&final.records===4,'CLEAN_FINAL_FIXTURE')
 check(JSON.stringify(final.calls)===JSON.stringify({subscribe:8,confirm:20,unsubscribe:8}),'EXACT_FAKE_API_COUNTS')
 check(contexts.length===closed.size&&closed.size===4&&journeys.length===4&&geometries.length===20&&screenshots.length===4&&openedPages===8&&closedPages===8,'FINITE_SCOPE_COMPLETE')
 emit('BOUNDARY',boundary());check(unexpected===0&&externalWrites===0&&ownedWrites===0&&pageErrors===0&&externalNavigations===0&&privateExternal===0&&privateReads===0,'CLEAN_BROWSER_BOUNDARY')
 const result={status:'PASS',frontend:facts.frontend,locales:2,journeys,geometries,screenshots,contexts:4,closed_contexts:4,pages:8,closed_pages:8,...boundary(),synthetic_api_calls:final.calls,synthetic_records:final.records,native_backend_connected:false,real_provider_calls:0,visual_review_pending:true,visual_sample_scope:'EN/ES390 signup; EN/ES1280 private preferences; all four contexts test both UIs'}
 await writeFile('/synthetic-evidence/review.json',JSON.stringify(result));emit('RESULT',result)
}catch(error){
 const diagnostic=page&&!page.isClosed()?await page.evaluate(()=>({path:location.pathname,width:innerWidth,scroll:document.documentElement.scrollWidth,dialogs:document.querySelectorAll('[aria-modal="true"]').length,forms:document.forms.length,buttons:document.querySelectorAll('button').length,email_fields:document.querySelectorAll('input[type="email"]').length})).catch(()=>null):null
 emit('FAILURE',{stage,step,reason:/^[A-Z_0-9]{1,100}$/.test(error?.message??'')?error.message:error?.name??'Error',diagnostic,...boundary()});process.exitCode=1
}finally{
 for(const context of contexts)if(!closed.has(context)){await context.close().catch(()=>{});closed.add(context)}
 if(browser)await browser.close().catch(()=>{})
}
