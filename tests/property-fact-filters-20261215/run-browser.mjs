import { readFile, writeFile } from 'node:fs/promises'
import { writeSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright-core'
const API='http://127.0.0.1:8918',WEB='http://127.0.0.1:4176'
const check=(value,reason)=>{if(!value)throw Error(reason)}
const emit=(kind,value)=>writeSync(1,'PROPERTY_FACTS_BROWSER_'+kind+' '+JSON.stringify(value)+'\n')
const fmt=(value,args={})=>value.replace(/\{\{(\w+)\}\}/g,(_,key)=>String(args[key]??''))
const id=n=>n===0?'18e0b859-d0d9-4e38-bbe0-448d332735b2':'30000000-0000-4000-8000-'+String(n).padStart(12,'0')
const factKeys=['seller_financing','gated_community','tax_exempt','construction_status']
const fields={sellerFinancing:'seller_financing',gatedCommunity:'gated_community',taxBenefit:'tax_exempt',constructionStatus:'construction_status'}
const absent=Object.fromEntries(factKeys.map(key=>[key,null]))
const compound={seller_financing:'listed',gated_community:'listed',tax_exempt:'listed',construction_status:'pre_construction'}
const legacy={purpose:'sale',rental_period:'month',price_currency:'USD',usd_to_dop:'59.5',features:['Oceanfront'],types:['villa'],locations:['Cabarete'],min_price:'100',max_price:'200000',baths:'0',min_area:'0',max_area:null,area_unit:'sqft'}
let browser,facts,page,stage='source',step='initial',unexpected=0,externalWrites=0,ownedWrites=0,pageErrors=0,blocked=0,externalNavigations=0
const contexts=[],closed=new Set(),journeys=[],geometries=[],screenshots=[],overlayClicks=[],unknownRequests=[],pageErrorSamples=[]
function requestSample(request,url,method){
 if(unknownRequests.length>=8)return
 const http=['http:','https:'].includes(url.protocol)
 unknownRequests.push({origin:http?url.origin.slice(0,160):'[non-http]',pathname:http?url.pathname.slice(0,240):'[non-http]',method:method.slice(0,12),resource:request.resourceType().slice(0,24),navigation:request.isNavigationRequest()})
}
function sanitizedMessage(error,limit){return String(error?.message??'').split('\n')[0].replace(/https?:\/\/[^\s"'<>]+/g,value=>{try{const url=new URL(value);return url.origin+url.pathname}catch{return '[url]'}}).replace(/[\x00-\x1f\x7f-\x9f]/g,' ').replace(/[^\s@]+@[^\s@]+/g,'[email]').slice(0,limit)}
function pageErrorSample(error){
 pageErrors++;if(pageErrorSamples.length>=4)return
 const name=/^[A-Za-z_][A-Za-z_0-9]{0,59}$/.test(error?.name??'')?error.name:'Error'
 pageErrorSamples.push({name,message:sanitizedMessage(error,400)})
}
function boundary(){return{unexpected_requests:unexpected,external_writes:externalWrites,owned_writes:ownedWrites,page_errors:pageErrors,external_navigations:externalNavigations,blocked_external_reads:blocked,contexts_opened:contexts.length,contexts_closed:closed.size,unknown_request_samples:unknownRequests,page_error_samples:pageErrorSamples}}
async function ledger(){const r=await fetch(API+'/__ci/ledger',{headers:{'X-Owned-Fixture':facts.nonce},signal:AbortSignal.timeout(3000)});check(r.status===200,'LEDGER_FAILED');return r.json()}
async function observe(predicate){for(let tick=0;tick<100;tick++){const value=await ledger();if(predicate(value))return value;await new Promise(resolve=>setTimeout(resolve,50))}throw Error('BOUNDED_LEDGER_WAIT')}
function matches(query,expected){return Object.entries(expected).every(([key,value])=>value===null?!(key in query):JSON.stringify(query[key])===JSON.stringify(Array.isArray(value)?value:[value]))}
function parity(list,map){
 const comparable=q=>Object.fromEntries(Object.entries(q).filter(([key])=>!['page','page_size','sort'].includes(key)).sort(([a],[b])=>a.localeCompare(b)))
 check(JSON.stringify(comparable(list.query))===JSON.stringify(comparable(map.query)),'MAP_LIST_FILTER_PARITY')
 check(list.total===map.total&&JSON.stringify(list.ids)===JSON.stringify(map.ids),'MAP_LIST_MEMBERSHIP_PARITY')
 check(map.mapped_total+map.unmapped_total===map.total,'MAP_COUNTS_COMPLETE')
}
async function pair(expected,after){
 const mapExpected=Object.fromEntries(Object.entries(expected).filter(([key])=>key!=='page'))
 const value=await observe(row=>{const reads=row.requests.slice(after);return reads.some(r=>r.path==='/listings'&&matches(r.query,expected))&&reads.some(r=>r.path==='/listings/map'&&matches(r.query,mapExpected))})
 const reads=value.requests.slice(after),list=reads.findLast(r=>r.path==='/listings'&&matches(r.query,expected)),map=reads.findLast(r=>r.path==='/listings/map'&&matches(r.query,mapExpected));parity(list,map);return{list,map}
}
async function visible(locator){await locator.waitFor({state:'visible'});return locator}
async function valueIs(locator,value){for(let tick=0;tick<100;tick++){if(await locator.inputValue()===value)return;await new Promise(resolve=>setTimeout(resolve,50))}throw Error('CONTROL_VALUE_NOT_READY')}
async function title(value){await visible(page.getByRole('main').getByText(value,{exact:true}).first())}
function panel(copy,width){return width===390?page.getByRole('dialog',{name:copy.filters,exact:true}):page.getByRole('complementary',{name:copy.filters,exact:true})}
async function openFilters(copy,width){
 if(width===390&&await panel(copy,width).count()===0)await page.getByRole('button',{name:new RegExp('^'+copy.filters+'(?: \\d+)?$')}).click()
 return visible(panel(copy,width).getByRole('form',{name:copy.facts.heading,exact:true}))
}
async function closeFilters(copy,width){if(width===390){await panel(copy,width).getByRole('button',{name:copy.sidebar.close,exact:true}).click();await panel(copy,width).waitFor({state:'detached'})}}
async function draft(form,copy,values){for(const field of Object.keys(fields))await form.getByRole('combobox',{name:copy.facts[field],exact:true}).selectOption(values[field]??'')}
async function negativeWindow(before,reason){await new Promise(resolve=>setTimeout(resolve,500));check((await ledger()).requests.length===before,reason)}
function members(result,values){check(result.list.total===values.length&&JSON.stringify([...result.list.ids].sort())===JSON.stringify(values.map(id).sort()),'EXACT_SYNTHETIC_MEMBERS')}
function urlFacts(expected){const params=new URL(page.url()).searchParams;for(const key of factKeys)check(expected[key]===null?!params.has(key):params.get(key)===expected[key],'APPLIED_URL_FACTS');check(![...params.keys()].some(key=>factKeys.some(name=>key.startsWith(name+'['))),'NO_BRACKET_REMAINS_AFTER_CORRECTION')}
async function shot(form,locale,width){
 const geometry=await form.evaluate(e=>{const r=e.getBoundingClientRect();return{viewport:innerWidth,left:r.left,right:r.right,height:r.height,scroll:document.documentElement.scrollWidth,controls:[...e.querySelectorAll('select,button')].every(x=>{const b=x.getBoundingClientRect();return b.width>0&&b.left>=-1&&b.right<=innerWidth+1})}})
 check(geometry.viewport===width&&geometry.left>=-1&&geometry.right<=width+1&&geometry.scroll<=width+1&&geometry.controls,'RESPONSIVE_FACT_GEOMETRY')
 geometries.push({locale,width,...geometry})
 const name=`${locale}-${width}-controls.png`,png=await form.screenshot({animations:'disabled'})
 check(png.length>8000&&png.length<2*1024*1024,'FINITE_SCREENSHOT_BYTES')
 const pngWidth=png.readUInt32BE(16),height=png.readUInt32BE(20);check(pngWidth>0&&pngWidth<=width&&height>0&&height<=2000,'FINITE_SCREENSHOT_GEOMETRY')
 await writeFile('/synthetic-evidence/'+name,png,{flag:'wx',mode:0o600});screenshots.push({name,locale,viewport_width:width,width:pngWidth,height,bytes:png.length,sha256:createHash('sha256').update(png).digest('hex')})
}
async function create(locale,width){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,timezoneId:'UTC',serviceWorkers:'block'})
 contexts.push(context);context.setDefaultTimeout(12000);context.setDefaultNavigationTimeout(20000)
 context.on('page',p=>p.on('pageerror',pageErrorSample))
 await context.addInitScript(locale=>{if(location.origin==='http://127.0.0.1:4176'){localStorage.setItem('ildr_lang',locale);Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true})}},locale)
 await context.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method()
  if([WEB,API].includes(u.origin)){if(!['GET','HEAD','OPTIONS'].includes(method)){ownedWrites++;unexpected++;requestSample(req,u,method);return route.abort()}return route.continue()}
  if(req.isNavigationRequest()){externalNavigations++;unexpected++}
  if(method!=='GET'){externalWrites++;unexpected++}
  const known=u.origin==='https://fonts.googleapis.com'&&u.pathname==='/css2'
   ||u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client'
   ||['https://code.tidio.co','http://code.tidio.co'].includes(u.origin)&&u.pathname==='/31bscsjpyxzsm0q0fxc65bs1aba5dsf1.js'&&!u.search&&!u.hash
   ||u.origin==='https://cdnjs.cloudflare.com'&&['/ajax/libs/twemoji/14.0.2/svg/1f1e9-1f1f4.svg','/ajax/libs/twemoji/14.0.2/svg/1f1e6-1f1f7.svg','/ajax/libs/twemoji/14.0.2/svg/1f1fa-1f1f8.svg'].includes(u.pathname)&&!u.search&&!u.hash
   ||u.origin==='https://open.er-api.com'&&u.pathname==='/v6/latest/USD'
   ||u.origin==='https://images.unsplash.com'&&u.pathname==='/photo-1683336474667-420dabe065b5'
  if(!known)unexpected++
  if(!known||req.isNavigationRequest()||method!=='GET')requestSample(req,u,method)
  blocked++;await route.abort('blockedbyclient')
 })
 return context
}
async function journey(locale,width,copy,tracking,lead){
 stage=locale+'_'+width;step='initial_oceanfront_page_two'
 const context=await create(locale,width);page=await context.newPage()
 await page.addLocatorHandler(page.getByRole('dialog',{name:lead.heading,exact:true}),async dialog=>{
  check(!overlayClicks.some(row=>row.locale===locale&&row.width===width&&row.action==='lead-dialog-close'),'BOUNDED_OPTIONAL_DIALOG_CLOSE')
  overlayClicks.push({locale,width,action:'lead-dialog-close'});await dialog.getByRole('button',{name:lead.close,exact:true}).click()
 },{times:1})
 const initial=new URLSearchParams({campaign:'owned',type:'Villa',location:'Cabarete',minPrice:'100',budget:'200000',feature:'Oceanfront',baths:'0',min_area:'0',area_unit:'sqft',page:'2'})
 const start=(await ledger()).requests.length;await page.goto(WEB+'/search/?'+initial,{waitUntil:'domcontentloaded'})
 const first=await pair({...legacy,...absent,page:'2'},start);check(first.list.total===26,'INITIAL_OCEANFRONT_COUNT');await title('Synthetic Standard 26')
 const measurement=page.getByRole('region',{name:tracking.heading,exact:true});await visible(measurement)
 await measurement.getByRole('button',{name:tracking.decline,exact:true}).click();await measurement.waitFor({state:'hidden'});overlayClicks.push({locale,width,action:'measurement-denied'})
 step='four_positive_drafts_no_transport'
 let form=await openFilters(copy,width),before=(await ledger()).requests.length
 await draft(form,copy,{sellerFinancing:'listed',gatedCommunity:'listed',taxBenefit:'listed',constructionStatus:'pre_construction'})
 await negativeWindow(before,'UNAPPLIED_FACTS_MUST_NOT_FETCH');check(new URL(page.url()).searchParams.get('page')==='2','DRAFT_RETAINS_PAGE')
 for(const key of factKeys)check(!new URL(page.url()).searchParams.has(key),'DRAFT_RETAINS_APPLIED_URL')
 step='apply_compound_facts'
 await form.getByRole('button',{name:copy.facts.apply,exact:true}).click()
 const applied=await pair({...legacy,...compound,page:'1'},before);members(applied,[0,5]);check(applied.map.mapped_total===1&&applied.map.unmapped_total===1,'COMPOUND_UNMAPPED_COUNT')
 check(!new URL(page.url()).searchParams.has('page'),'APPLY_RESETS_PAGINATION');urlFacts(compound)
 await shot(form,locale,width);await closeFilters(copy,width);await title('Synthetic Financing Preconstruction');await title('Synthetic Financing Preconstruction Two')
 step='expanded_current_result_map'
 await page.getByRole('button',{name:copy.map.open,exact:true}).click()
 const dialog=page.getByRole('dialog',{name:copy.map.title,exact:true});await visible(dialog);await visible(dialog.getByText(copy.map.unavailable,{exact:true}))
 await visible(dialog.getByRole('button',{name:/Synthetic Financing Preconstruction Two/}));check(await dialog.getByRole('button',{name:/Synthetic Standard 26/}).count()===0,'MAP_PANEL_MATCHES_CURRENT_FACTS')
 await dialog.getByRole('button',{name:copy.map.return_to_results,exact:true}).click();await dialog.waitFor({state:'detached'})
 step='each_positive_and_known_stage'
 const cases=[
  [{sellerFinancing:'listed'},{seller_financing:'listed'},[0,1,5],'Synthetic Financing Underconstruction'],
  [{gatedCommunity:'listed'},{gated_community:'listed'},[0,1,5,6],'Synthetic Gated Only'],
  [{taxBenefit:'listed'},{tax_exempt:'listed'},[0,3,5],'Synthetic Tax Benefit'],
  [{constructionStatus:'under_construction'},{construction_status:'under_construction'},[1],'Synthetic Financing Underconstruction'],
  [{constructionStatus:'completed'},{construction_status:'completed'},[3,7],'Synthetic Completed'],
  [{constructionStatus:'pre_construction'},{construction_status:'pre_construction'},[0,5],'Synthetic Financing Preconstruction Two'],
 ]
 for(const [values,wire,ids,lastTitle]of cases){
  form=await openFilters(copy,width);before=(await ledger()).requests.length;await draft(form,copy,values);await form.getByRole('button',{name:copy.facts.apply,exact:true}).click()
  const result=await pair({...legacy,...absent,...wire,page:'1'},before);members(result,ids);urlFacts({...absent,...wire});await closeFilters(copy,width);await title(lastTitle)
 }
 step='removable_chip_preserves_other_facts'
 form=await openFilters(copy,width);before=(await ledger()).requests.length;await draft(form,copy,{sellerFinancing:'listed',gatedCommunity:'listed',taxBenefit:'listed',constructionStatus:'pre_construction'});await form.getByRole('button',{name:copy.facts.apply,exact:true}).click();members(await pair({...legacy,...compound,page:'1'},before),[0,5]);await closeFilters(copy,width)
 before=(await ledger()).requests.length;await page.getByRole('main').getByRole('button',{name:fmt(copy.remove_filter,{label:copy.facts.sellerFinancing}),exact:true}).click()
 members(await pair({...legacy,...compound,seller_financing:null,page:'1'},before),[0,5]);urlFacts({...compound,seller_financing:null})
 step='global_clear_discards_unsubmitted_fact_draft'
 form=await openFilters(copy,width);await draft(form,copy,{sellerFinancing:'listed',constructionStatus:'under_construction'});before=(await ledger()).requests.length
 await panel(copy,width).getByRole('button',{name:copy.sidebar.clear_all_filters,exact:true}).click()
 const reset=await pair({...absent,purpose:'sale',rental_period:'month',page:'1',features:null,baths:null,min_area:null,max_area:null,area_unit:null,types:null,locations:null,min_price:null,max_price:null},before)
 check(reset.list.total===28,'GLOBAL_RESET_RESTORES_ALL_DECLARED_RECORDS')
 for(const field of Object.keys(fields))await valueIs(form.getByRole('combobox',{name:copy.facts[field],exact:true}),'')
 const cleared=new URL(page.url()).searchParams;check(cleared.size===1&&cleared.get('campaign')==='owned','RESET_PRESERVES_UNRELATED_TRACKING');await closeFilters(copy,width)
 step='url_restores_facts'
 const restored=new URLSearchParams(initial);restored.delete('page');for(const[key,value]of Object.entries(compound))restored.set(key,value)
 before=(await ledger()).requests.length;await page.goto(WEB+'/search/?'+restored,{waitUntil:'domcontentloaded'});members(await pair({...legacy,...compound,page:'1'},before),[0,5]);form=await openFilters(copy,width)
 for(const [field,key]of Object.entries(fields))check(await form.getByRole('combobox',{name:copy.facts[field],exact:true}).inputValue()===compound[key],'URL_RESTORES_CONTROL_VALUE');await closeFilters(copy,width)
 step='invalid_repeated_and_bracket_links_zero_dispatch'
 const invalid=['seller_financing=false','construction_status=off_plan','tax_exempt=listed&tax_exempt=listed','seller_financing%5B%5D=listed&construction_status%5B0%5D=completed']
 for(const query of invalid){
  before=(await ledger()).requests.length;await page.goto(WEB+'/search/?feature=Oceanfront&campaign%5Bkeep%5D=owned&'+query,{waitUntil:'domcontentloaded'})
  await visible(page.getByRole('alert').filter({hasText:copy.facts.invalid_url}));await negativeWindow(before,'INVALID_LINK_MUST_NOT_DISPATCH_LIST_MAP')
 }
 step='explicit_bracket_apply_recovers'
 before=(await ledger()).requests.length;form=await openFilters(copy,width);await draft(form,copy,{sellerFinancing:'listed'});await form.getByRole('button',{name:copy.facts.apply,exact:true}).click()
 members(await pair({...absent,seller_financing:'listed',purpose:'sale',rental_period:'month',features:['Oceanfront'],page:'1'},before),[0,1,5]);urlFacts({...absent,seller_financing:'listed'});check(new URL(page.url()).searchParams.get('campaign[keep]')==='owned','APPLY_RETAINS_UNRELATED_BRACKET_TRACKING');await closeFilters(copy,width);await title('Synthetic Financing Underconstruction')
 step='explicit_bracket_clear_recovers_without_widening'
 before=(await ledger()).requests.length;await page.goto(WEB+'/search/?feature=Oceanfront&campaign%5Bkeep%5D=owned&seller_financing%5B%5D=listed&construction_status%5B0%5D=completed',{waitUntil:'domcontentloaded'})
 await visible(page.getByRole('alert').filter({hasText:copy.facts.invalid_url}));await negativeWindow(before,'BRACKET_CLEAR_BEFORE_ACTION_ZERO_DISPATCH')
 before=(await ledger()).requests.length;await page.getByRole('alert').filter({hasText:copy.facts.invalid_url}).getByRole('button',{name:copy.facts.clear,exact:true}).click()
 const recovered=await pair({...absent,purpose:'sale',rental_period:'month',features:['Oceanfront'],page:'1'},before);check(recovered.list.total===26,'CORRECTED_LINK_RETAINS_OCEANFRONT');urlFacts(absent)
 check(new URL(page.url()).searchParams.get('campaign[keep]')==='owned','BRACKET_CORRECTION_RETAINS_UNRELATED_TRACKING');await title('Synthetic Financing Preconstruction')
 journeys.push({locale,width,checks:['four_positive_controls','draft_before_apply','page_reset','positive_counts','known_stages','map_list_parity','oceanfront_dimensions','current_map_panel','removable_chips','global_reset_unsaved_draft','url_restore','invalid_repeated_bracket_zero_dispatch','explicit_bracket_recovery'],real_map_provider:false})
 await context.close();closed.add(context);page=null;emit('JOURNEY',{locale,width,status:'PASS'})
}
try{
 check(process.platform==='linux'&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='ilovedrrealty/iLoveDRRealty','EXACT_HOSTED_REQUIRED')
 facts=JSON.parse(await readFile('/browser-run/owned.json','utf8'));check(facts.scope==='owned-property-fact-filters-20261215'&&/^[a-f0-9]{40}$/.test(facts.frontend),'EXACT_SOURCE_REQUIRED')
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
 for(const locale of['en','es']){const copy=JSON.parse(await readFile('/browser-run/'+locale+'.json','utf8')).landing;for(const width of[390,1280])await journey(locale,width,copy.search,copy.tracking,copy.lead_capture)}
 stage='final';step='read_only_boundary';const final=await ledger();check(final.refused===0&&final.malformed===0&&final.non_get===0,'GET_ONLY_FIXTURE_BOUNDARY')
 check(contexts.length===4&&closed.size===4&&journeys.length===4&&geometries.length===4&&screenshots.length===4,'FINITE_COMPLETE_SCOPE');check(unexpected===0&&externalWrites===0&&ownedWrites===0&&pageErrors===0&&externalNavigations===0,'CLEAN_BROWSER_BOUNDARY')
 check(overlayClicks.filter(row=>row.action==='measurement-denied').length===4&&overlayClicks.length<=8,'FINITE_ORDINARY_OVERLAY_CHOICES')
 const result={status:'PASS',frontend:facts.frontend,locales:2,journeys,geometries,screenshots,overlay_clicks:overlayClicks,contexts:contexts.length,closed_contexts:closed.size,unexpected_requests:unexpected,external_writes:externalWrites,owned_writes:ownedWrites,page_errors:pageErrors,blocked_external_reads:blocked,external_navigations:externalNavigations,real_provider_calls:0,native_backend_connected:false,visual_review_pending:true,boundary:boundary()}
 await writeFile('/synthetic-evidence/review.json',JSON.stringify(result),{flag:'wx',mode:0o600});emit('RESULT',result)
}catch(error){let ui=null;try{if(page&&!page.isClosed())ui=await page.evaluate(()=>({path:location.pathname,dialogs:[...document.querySelectorAll('[role="dialog"]')].slice(0,4).map(e=>({label:e.getAttribute('aria-label'),labelledby:e.getAttribute('aria-labelledby')})),forms:document.querySelectorAll('form[aria-label]').length,alerts:document.querySelectorAll('[role="alert"]').length,width:innerWidth,scroll:document.documentElement.scrollWidth}))}catch{}emit('FAILURE',{stage,step,reason:/^[A-Z_0-9]{1,100}$/.test(error?.message??'')?error.message:error?.name==='TimeoutError'?'BOUNDED_BROWSER_TIMEOUT':'BROWSER_ASSERTION',error_type:error?.name??'Error',action_message:sanitizedMessage(error,2000),ui,boundary:boundary()});process.exitCode=1}
finally{for(const context of contexts)if(!closed.has(context)){await context.close().catch(()=>{});closed.add(context)}try{if(browser)await browser.close()}finally{emit('BOUNDARY',boundary())}}
