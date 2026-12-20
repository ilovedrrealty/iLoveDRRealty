import {readFile,writeFile} from 'node:fs/promises'
import {writeSync} from 'node:fs'
import {chromium} from 'playwright-core'
const API='http://127.0.0.1:8918',SITE='http://127.0.0.1:4176'
const check=(value,reason)=>{if(!value)throw Error(reason)}
const emit=(kind,value)=>writeSync(1,'CONTACT_ACTIONS_UI_BROWSER_'+kind+' '+JSON.stringify(value)+'\n')
const contexts=[],closed=new Set(),journeys=[],geometries=[],screenshots=[],unknownRequests=[],pageErrorSamples=[]
let facts,browser,page,draftDiagnostic=null,stage='source',step='initial',unexpected=0,externalWrites=0,ownedWrites=0,pageErrors=0,blocked=0,externalNavigations=0,tidioReads=0
function requestSample(request,url,method){
 if(unknownRequests.length>=8)return
 const http=['http:','https:'].includes(url.protocol)
 unknownRequests.push({origin:http?url.origin.slice(0,160):'[non-http]',pathname:http?url.pathname.slice(0,240):'[non-http]',method:method.slice(0,12),resource:request.resourceType().slice(0,24),navigation:request.isNavigationRequest()})
}
function pageErrorSample(error){
 pageErrors++;if(pageErrorSamples.length>=4)return
 const name=/^[A-Za-z_][A-Za-z_0-9]{0,59}$/.test(error?.name??'')?error.name:'Error'
 const message=String(error?.message??'').split('\n')[0].replace(/https?:\/\/[^\s"'<>]+/g,value=>{try{const url=new URL(value);return url.origin+url.pathname}catch{return '[url]'}}).replace(/[\x00-\x1f\x7f-\x9f]/g,' ').replace(/[^\s@]+@[^\s@]+/g,'[email]').slice(0,400)
 pageErrorSamples.push({name,message})
}
function boundary(){return{unexpected_requests:unexpected,external_writes:externalWrites,unexpected_owned_writes:ownedWrites,page_errors:pageErrors,external_navigations:externalNavigations,blocked_external_reads:blocked,blocked_exact_tidio_reads:tidioReads,contexts_opened:contexts.length,contexts_closed:closed.size,unknown_request_samples:unknownRequests,page_error_samples:pageErrorSamples}}
async function ledger(){const response=await fetch(API+'/__ci/ledger',{headers:{'X-Owned-Fixture':facts.nonce},signal:AbortSignal.timeout(3000)});check(response.status===200,'LEDGER_FAILED');return response.json()}
async function create(locale,width){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,timezoneId:'UTC',serviceWorkers:'block'})
 contexts.push(context);context.setDefaultTimeout(12000);context.setDefaultNavigationTimeout(20000)
 context.on('page',p=>p.on('pageerror',pageErrorSample))
 await context.addInitScript(locale=>{if(location.origin==='http://127.0.0.1:4176'){localStorage.setItem('ildr_lang',locale);Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true})}},locale)
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url()),method=request.method()
  if([API,SITE].includes(url.origin)){
   if(!['GET','HEAD','OPTIONS'].includes(method)){ownedWrites++;unexpected++;requestSample(request,url,method);await route.abort('blockedbyclient');return}
   await route.continue();return
  }
  if(request.isNavigationRequest()){externalNavigations++;unexpected++}
  if(method!=='GET'){externalWrites++;unexpected++}
  const tidio=method==='GET'&&['https://code.tidio.co','http://code.tidio.co'].includes(url.origin)&&url.pathname==='/31bscsjpyxzsm0q0fxc65bs1aba5dsf1.js'&&!url.search&&!url.hash
  if(tidio)tidioReads++
  const known=tidio
   ||url.origin==='https://fonts.googleapis.com'&&url.pathname==='/css2'
   ||url.origin==='https://accounts.google.com'&&url.pathname==='/gsi/client'
   ||url.origin==='https://cdnjs.cloudflare.com'&&['/ajax/libs/twemoji/14.0.2/svg/1f1e9-1f1f4.svg','/ajax/libs/twemoji/14.0.2/svg/1f1e6-1f1f7.svg','/ajax/libs/twemoji/14.0.2/svg/1f1fa-1f1f8.svg'].includes(url.pathname)&&!url.search&&!url.hash
   ||url.origin==='https://images.unsplash.com'&&['/photo-1683336474667-420dabe065b5','/photo-1613977257363-707ba9348227','/photo-1560518883-ce09059eeffa'].includes(url.pathname)
  if(!known)unexpected++
  if(!known||request.isNavigationRequest()||method!=='GET')requestSample(request,url,method)
  blocked++;await route.abort('blockedbyclient')
 })
 return context
}
async function focusIs(locator){check(await locator.evaluate(element=>element===document.activeElement),'KEYBOARD_LINK_FOCUS')}
async function enterPhone(field, number) {
  check(/^\+[0-9]{1,15}$/.test(number), 'FINITE_SYNTHETIC_PHONE_INPUT')
  await field.focus()
  await field.press('ControlOrMeta+A')
  await field.pressSequentially(number, { delay: 5 })
  let retained = false
  for (let attempt = 0; attempt < 40; attempt++) {
    if ((await field.inputValue()).replace(/\D/g, '') === number.slice(1)) { retained = true; break }
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  check(retained, 'COMPLETE_TYPED_PHONE_RETAINED')
}
async function draftState(container){return container.evaluate(element=>({
 name:element.querySelector('input:not([type])')?.value,
 email:element.querySelector('input[type="email"]')?.value,
 phone:element.querySelector('input[type="tel"]')?.value,
 interest:element.querySelector('select')?.value,
 message:element.querySelector('textarea')?.value,
 consent:element.querySelector('input[type="checkbox"]')?.checked,
}))}
async function journey(locale,width,copies){
 stage=locale+'_'+width;step='compiled_contact_and_ordinary_consent';draftDiagnostic=null
 const context=await create(locale,width);page=await context.newPage();const start=await ledger(),copy=copies.contact
 await page.goto(SITE+'/contact/?lang='+locale,{waitUntil:'domcontentloaded'})
 const region=page.getByRole('region',{name:copies.tracking.heading,exact:true});await region.waitFor({state:'visible'})
 await region.getByRole('button',{name:copies.tracking.decline,exact:true}).click();await region.waitFor({state:'hidden'})
 const ownedHeading=locale==='en'?'OWNED Contact channels':'OWNED Opciones de contacto'
 await page.getByRole('heading',{name:ownedHeading,exact:true}).waitFor({state:'visible'})
 const name=page.getByPlaceholder(copy.form.name_placeholder,{exact:true});await name.fill('Synthetic Contact Visitor')
 const form=page.getByRole('heading',{name:copy.form.heading,exact:true}).locator('..')
 await form.locator('input[type="email"]').fill('contact-draft@example.invalid')
 step='type_complete_synthetic_phone';await enterPhone(form.locator('input[type="tel"]'), '+18095550123')
 step='remaining_draft_and_full_retention'
 await form.locator('select').selectOption('Renting a property')
 await form.locator('textarea').fill('PRIVATE_SYNTHETIC_CONTACT_NOTE')
 const before=await draftState(form)
 draftDiagnostic={checks:{name:before.name==='Synthetic Contact Visitor',email:before.email==='contact-draft@example.invalid',message:before.message==='PRIVATE_SYNTHETIC_CONTACT_NOTE',interest:before.interest==='Renting a property',phone:typeof before.phone==='string'&&before.phone.replace(/\D/g,'')==='18095550123',consent:before.consent===false},phone_present:typeof before.phone==='string',phone_digit_count:typeof before.phone==='string'?before.phone.replace(/\D/g,'').length:0,selectors:await form.evaluate(element=>({untyped_name_inputs:element.querySelectorAll('input:not([type])').length,email_inputs:element.querySelectorAll('input[type="email"]').length,tel_inputs:element.querySelectorAll('input[type="tel"]').length,selects:element.querySelectorAll('select').length,textareas:element.querySelectorAll('textarea').length,checkboxes:element.querySelectorAll('input[type="checkbox"]').length}))}
 check(before.name==='Synthetic Contact Visitor'&&before.email==='contact-draft@example.invalid'&&before.message==='PRIVATE_SYNTHETIC_CONTACT_NOTE'&&before.interest==='Renting a property'&&before.phone.replace(/\D/g,'')==='18095550123'&&before.consent===false,'DRAFT_FIELDS_RETAINED')
 step='legacy_copy_and_actual_business_destinations'
 const links=[
  page.getByRole('link',{name:copy.actions.whatsapp.action+' · +1 (809) 610-8094',exact:true}),
  page.getByRole('link',{name:copy.actions.call.action+' · +1 (809) 610-8094',exact:true}),
  page.getByRole('link',{name:copy.actions.directions.action+' · Hotel Kaoba, Cabarete',exact:true}),
 ]
 const hrefs=[]
 for(const link of links){check(await link.count()===1,'EXACT_NAMED_LINK');hrefs.push(await link.getAttribute('href'))}
 const whatsapp=new URL(hrefs[0]),directions=new URL(hrefs[2])
 check(whatsapp.origin==='https://wa.me'&&whatsapp.pathname==='/18096108094'&&whatsapp.searchParams.get('text')===copy.actions.whatsapp.draft,'APPROVED_WHATSAPP_DRAFT')
 check(hrefs[1]==='tel:+18096108094','APPROVED_TELEPHONE')
 check(directions.origin==='https://www.google.com'&&directions.pathname==='/maps/search/'&&directions.searchParams.get('query')==='Hotel Kaoba, Cabarete, Dominican Republic'&&!directions.searchParams.has('key'),'KNOWN_MEETING_DIRECTIONS')
 for(const href of hrefs)for(const value of ['Synthetic Contact Visitor','contact-draft@example.invalid','18095550123','PRIVATE_SYNTHETIC_CONTACT_NOTE'])check(!decodeURIComponent(href).includes(value),'NO_DRAFT_IN_DESTINATION')
 const body=await page.locator('body').innerText(),actionText=(await Promise.all(links.map(link=>link.innerText()))).join('\n')
 check(!body.includes('LEGACY_')&&!body.includes('+19995550001')&&!actionText.includes('Winston Churchill')&&!actionText.includes('Santo Domingo'),'LEGACY_COPY_CANNOT_OVERRIDE_CONTACT_FACTS')
 for(const id of ['whatsapp','call','directions'])await page.getByText(copy.actions[id].description,{exact:true}).waitFor({state:'visible'})
 await page.locator('script[src*="code.tidio.co/"]').waitFor({state:'attached'})
 check(await page.locator('script[src*="code.tidio.co/"]').count()===1,'ACTUAL_OFF_BUILD_TIDIO_PRESENT')
 step='real_tab_focus_without_link_activation'
 await links[0].focus();await focusIs(links[0]);await page.keyboard.press('Tab');await focusIs(links[1]);await page.keyboard.press('Tab');await focusIs(links[2])
 await page.keyboard.press('Shift+Tab');await focusIs(links[1]);await page.keyboard.press('Shift+Tab');await focusIs(links[0])
 const after=await draftState(form);check(JSON.stringify(after)===JSON.stringify(before),'LINK_FOCUS_PRESERVES_DRAFT_AND_CONSENT')
 check(page.url()===SITE+'/contact/?lang='+locale,'NO_EXTERNAL_LINK_NAVIGATION')
 step='card_geometry_and_finite_preview'
 for(let index=0;index<links.length;index++){
  const box=await links[index].evaluate(element=>{const rect=element.getBoundingClientRect();return{left:rect.left,right:rect.right,height:rect.height,width:innerWidth,scroll:document.documentElement.scrollWidth}})
  check(box.width===width&&box.left>=-1&&box.right<=width+1&&box.height>=44&&box.scroll<=width+1,'CONTACT_CARD_MOBILE_GEOMETRY')
  geometries.push({locale,width,action:['whatsapp','call','directions'][index],...box})
 }
 const pageSize=await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight}))
 check(pageSize.width<=width+1&&pageSize.height>0&&pageSize.height<=6000&&pageSize.width*pageSize.height<=8000000,'BOUNDED_FULL_PAGE')
 const filename=locale+'-'+width+'-contact.png';await page.screenshot({path:'/synthetic-evidence/'+filename,fullPage:true,animations:'disabled'});screenshots.push(filename)
 const end=await ledger();check(end.settings_reads>start.settings_reads&&end.unexpected_writes===0&&end.refused===0&&end.malformed===0,'READ_ONLY_FIXTURE_BOUNDARY')
 journeys.push({locale,width,checks:['compiled_contact','legacy_override_isolation','named_business_destinations','private_draft_not_in_links','actual_tab_focus_cycle','same_draft_and_unchecked_consent','card_geometry','no_writes_or_external_navigation'],keyboard_focus_checks:5,action_links:3,draft_preserved:true,consent_unchanged:true,old_overrides_applied_and_ignored:true,external_links_activated:0,form_submissions:0,screenshot:filename})
 await context.close();closed.add(context);page=null;emit('JOURNEY',{locale,width,status:'PASS'})
}
try{
 check(process.platform==='linux'&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='ilovedrrealty/iLoveDRRealty','EXACT_HOSTED_REQUIRED')
 facts=JSON.parse(await readFile('/browser-run/owned.json','utf8'));check(facts.scope==='owned-contact-actions-repair-20261215','EXACT_SCOPE_REQUIRED')
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
 for(const locale of ['en','es']){const copies=JSON.parse(await readFile('/browser-run/'+locale+'.json','utf8')).landing;for(const width of [390,1280])await journey(locale,width,copies)}
 const final=await ledger()
 check(final.refused===0&&final.malformed===0&&final.unexpected_writes===0,'CLEAN_FIXTURE_BOUNDARY')
 check(contexts.length===closed.size&&closed.size===4&&journeys.length===4&&geometries.length===12&&screenshots.length===4,'FINITE_COMPLETE_SCOPE')
 emit('BOUNDARY',boundary())
 check(unexpected===0&&externalWrites===0&&ownedWrites===0&&pageErrors===0&&externalNavigations===0,'CLEAN_BROWSER_BOUNDARY')
 const result={status:'PASS',frontend:facts.frontend,locales:2,journeys,geometries,screenshots,contexts:contexts.length,closed_contexts:closed.size,unexpected_requests:unexpected,external_writes:externalWrites,unexpected_owned_writes:ownedWrites,page_errors:pageErrors,blocked_external_reads:blocked,external_navigations:externalNavigations,form_submissions:0,fixture_writes:final.unexpected_writes,real_provider_calls:0,native_backend_connected:false,visual_review_pending:true,boundary:boundary()}
 await writeFile('/synthetic-evidence/review.json',JSON.stringify(result));emit('RESULT',result)
}catch(error){
 let ui=null,counts=null
 try{if(page&&!page.isClosed())ui=await page.evaluate(()=>{const phone=document.querySelector('input[type="tel"]'),digits=(phone?.value??'').replace(/\D/g,'');return{path:location.pathname,dialogs:document.querySelectorAll('[role="dialog"]').length,width:innerWidth,scroll:document.documentElement.scrollWidth,active:document.activeElement?.tagName,tel_inputs:document.querySelectorAll('input[type="tel"]').length,phone_present:Boolean(phone),phone_digit_count:digits.length,phone_expected_digits:digits==='18095550123'}});counts=await ledger()}catch{}
 emit('FAILURE',{stage,step,reason:/^[A-Z_0-9]{1,100}$/.test(error?.message??'')?error.message:error?.name==='TimeoutError'?'BOUNDED_BROWSER_TIMEOUT':'BROWSER_ASSERTION',error_type:error?.name??'Error',action_message:String(error?.message??'').slice(0,2000),ui,counts,draft_diagnostic:draftDiagnostic,boundary:boundary()});process.exitCode=1
}finally{for(const context of contexts)if(!closed.has(context)){await context.close().catch(()=>{});closed.add(context)}if(browser)await browser.close()}
