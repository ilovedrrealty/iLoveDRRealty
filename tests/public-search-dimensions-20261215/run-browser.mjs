import { readFile, writeFile } from 'node:fs/promises'
import { writeSync } from 'node:fs'
import { chromium } from 'playwright-core'
const API='http://127.0.0.1:8918', WEB='http://127.0.0.1:4176'
const check=(value,reason)=>{if(!value)throw Error(reason)}
const emit=(kind,value)=>writeSync(1,'DIMENSIONS_BROWSER_'+kind+' '+JSON.stringify(value)+'\n')
let browser,facts,page,stage='source',step='initial',unexpected=0,externalWrites=0,ownedWrites=0,pageErrors=0,blocked=0
const contexts=[],closed=new Set(),journeys=[],geometries=[],screenshots=[]
async function ledger(){const r=await fetch(API+'/__ci/ledger',{headers:{'X-Owned-Fixture':facts.nonce},signal:AbortSignal.timeout(3000)});check(r.status===200,'LEDGER_FAILED');return r.json()}
async function observe(predicate){for(let i=0;i<100;i++){const row=await ledger();if(predicate(row))return row;await new Promise(resolve=>setTimeout(resolve,50))}throw Error('BOUNDED_LEDGER_WAIT')}
function queryMatches(query,expected){return Object.entries(expected).every(([k,v])=>v===null?!(k in query):JSON.stringify(query[k])===JSON.stringify(Array.isArray(v)?v:[v]))}
function parity(list,map){const comparable=q=>Object.fromEntries(Object.entries(q).filter(([k])=>!['page','page_size','sort'].includes(k)).sort(([a],[b])=>a.localeCompare(b)));check(JSON.stringify(comparable(list.query))===JSON.stringify(comparable(map.query)),'EXACT_MAP_LIST_FILTER_PARITY');check(list.total===map.total&&JSON.stringify(list.ids)===JSON.stringify(map.ids),'MAP_LIST_MEMBERSHIP_PARITY')}
async function pair(expected,after=0){const row=await observe(value=>{const batch=value.requests.slice(after);return batch.some(r=>r.path==='/listings'&&queryMatches(r.query,expected))&&batch.some(r=>r.path==='/listings/map'&&queryMatches(r.query,Object.fromEntries(Object.entries(expected).filter(([k])=>k!=='page'))))});const batch=row.requests.slice(after),list=batch.findLast(r=>r.path==='/listings'&&queryMatches(r.query,expected)),map=batch.findLast(r=>r.path==='/listings/map'&&queryMatches(r.query,Object.fromEntries(Object.entries(expected).filter(([k])=>k!=='page'))));parity(list,map);return{list,map}}
async function visible(locator){await locator.waitFor({state:'visible'});return locator}
async function text(page,value){return visible(page.getByText(value,{exact:true}).first())}
async function create(locale,width){
 const context=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,timezoneId:'UTC',serviceWorkers:'block'})
 contexts.push(context);context.setDefaultTimeout(12000);context.setDefaultNavigationTimeout(20000)
 context.on('page',p=>p.on('pageerror',()=>pageErrors++))
 await context.addInitScript(locale=>{if(location.origin==='http://127.0.0.1:4176'){localStorage.setItem('ildr_lang',locale);Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true})}},locale)
 await context.route('**/*',async route=>{
  const r=route.request(),u=new URL(r.url()),m=r.method()
  if([WEB,API].includes(u.origin)){if(!['GET','HEAD','OPTIONS'].includes(m)){ownedWrites++;unexpected++;await route.abort();return}await route.continue();return}
  if(m!=='GET'){externalWrites++;unexpected++}
  const known=u.origin==='https://fonts.googleapis.com'&&u.pathname==='/css2'
   ||u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client'
   ||['https://code.tidio.co','http://code.tidio.co'].includes(u.origin)&&u.pathname==='/31bscsjpyxzsm0q0fxc65bs1aba5dsf1.js'&&!u.search&&!u.hash
   ||u.origin==='https://cdnjs.cloudflare.com'&&['/ajax/libs/twemoji/14.0.2/svg/1f1e9-1f1f4.svg','/ajax/libs/twemoji/14.0.2/svg/1f1e6-1f1f7.svg','/ajax/libs/twemoji/14.0.2/svg/1f1fa-1f1f8.svg'].includes(u.pathname)&&!u.search&&!u.hash
   ||u.origin==='https://open.er-api.com'&&u.pathname==='/v6/latest/USD'
   ||u.origin==='https://images.unsplash.com'&&u.pathname==='/photo-1683336474667-420dabe065b5'
  if(!known)unexpected++
  blocked++;await route.abort('blockedbyclient')
 })
 return context
}
async function openFilters(copy,width){if(width===390)await page.getByRole('button',{name:new RegExp('^'+copy.filters+'(?: \\d+)?$')}).click();return visible(page.locator('form[aria-label]:visible').filter({has:page.getByRole('button',{name:copy.dimensions.apply,exact:true})}))}
async function closeFilters(copy,width){if(width===390)await page.getByRole('button',{name:copy.sidebar.close,exact:true}).click()}
async function geometry(form,locale,width){const row=await form.evaluate(e=>{const r=e.getBoundingClientRect();return{width:innerWidth,left:r.left,right:r.right,scroll:document.documentElement.scrollWidth,controls:[...e.querySelectorAll('input,select,button')].every(x=>{const b=x.getBoundingClientRect();return b.width>0&&b.left>=-1&&b.right<=innerWidth+1})}});check(row.width===width&&row.left>=-1&&row.right<=width+1&&row.scroll<=width+1&&row.controls,'RESPONSIVE_SIZE_CONTROL_GEOMETRY');geometries.push({locale,width,...row})}
async function shot(locator,name){check(/^(en|es)-(390|1280)-(controls|map)\.png$/.test(name),'SCREENSHOT_NAME');await locator.screenshot({path:'/synthetic-evidence/'+name,animations:'disabled'});screenshots.push(name)}
async function negativeWindow(before,reason){await new Promise(resolve=>setTimeout(resolve,500));check((await ledger()).requests.length===before,reason)}
const dimensionsAbsent={baths:null,min_area:null,max_area:null,area_unit:null}
const SPATIAL='radius,19.75,-70.4,5'
const legacy={purpose:'rent',rental_period:'day',min_price:'10',max_price:'100',types:['villa'],locations:['Cabarete'],spatial:SPATIAL}
async function journey(locale,width,copy){
 stage=locale+'_'+width;step='initial_compound_url'
 const context=await create(locale,width);page=await context.newPage()
 const initial=new URLSearchParams({purpose:'rent',rentalPeriod:'day',minPrice:'10',budget:'100',type:'Villa',location:'Cabarete',spatial:SPATIAL,campaign:'owned',baths:'0',min_area:'0',area_unit:'m2'})
 const begin=(await ledger()).requests.length
 await page.goto(WEB+'/search/?'+initial,{waitUntil:'domcontentloaded'})
 await text(page,'Synthetic Zero Bath')
 const initialPair=await pair({...legacy,baths:'0',min_area:'0',max_area:null,area_unit:'m2',page:'1'},begin)
 check(initialPair.list.total===25,'EXPLICIT_ZERO_KNOWN_AREA_MEMBERSHIP')
 step='pagination_keeps_dimensions'
 const next=page.getByRole('button',{name:copy.pagination.next,exact:true}).first();await next.click()
 await observe(value=>value.requests.slice(begin).some(r=>r.path==='/listings'&&queryMatches(r.query,{...legacy,baths:'0',min_area:'0',area_unit:'m2',page:'2'})))
 check(new URL(page.url()).searchParams.get('page')==='2','PAGE_URL_PARITY')
 step='apply_exact_metric'
 let form=await openFilters(copy,width)
 const baths=()=>form.getByLabel(copy.dimensions.baths,{exact:true}),low=()=>form.getByLabel(copy.dimensions.minArea,{exact:true}),high=()=>form.getByLabel(copy.dimensions.maxArea,{exact:true}),unit=()=>form.getByLabel(copy.dimensions.unit,{exact:true})
 const beforeDraft=(await ledger()).requests.length
 await baths().fill('2.5');await low().fill('185.80608000');await high().fill('185.80608000')
 await negativeWindow(beforeDraft,'DRAFT_MUST_NOT_FETCH')
 await form.getByRole('button',{name:copy.dimensions.apply,exact:true}).click()
 const exact=await pair({...legacy,baths:'2.5',min_area:'185.80608000',max_area:'185.80608000',area_unit:'m2',page:'1'},beforeDraft)
 check(exact.list.total===1,'EXACT_EIGHT_DECIMAL_MEMBERSHIP');check(!new URL(page.url()).searchParams.has('page'),'APPLY_RESETS_PAGE')
 await geometry(form,locale,width);await shot(form,locale+'-'+width+'-controls.png')
 await closeFilters(copy,width);await text(page,'Synthetic Half Bath');await text(page,'185.81 m²')
 step='unit_draft_does_not_relabel_results'
 form=await openFilters(copy,width);const beforeUnit=(await ledger()).requests.length
 await unit().selectOption('sqft');check(await low().inputValue()===''&&await high().inputValue()==='','UNIT_CLEARS_BOTH_DRAFT_BOUNDS')
 await negativeWindow(beforeUnit,'UNIT_DRAFT_MUST_NOT_FETCH')
 check(new URL(page.url()).searchParams.get('area_unit')==='m2','UNIT_DRAFT_PRESERVES_APPLIED_URL')
 await closeFilters(copy,width);await text(page,'185.81 m²')
 form=await openFilters(copy,width)
 // A mobile close unmounts the draft form; reselect its unit deliberately.
 if(await unit().inputValue()!=='sqft')await unit().selectOption('sqft')
 await baths().fill('0');await low().fill('1000.00000000');await high().fill('1000.00000000')
 const beforeImperial=(await ledger()).requests.length;await form.getByRole('button',{name:copy.dimensions.apply,exact:true}).click()
 const imperial=await pair({...legacy,baths:'0',min_area:'1000.00000000',max_area:'1000.00000000',area_unit:'sqft',page:'1'},beforeImperial)
 check(imperial.list.total===1,'IMPERIAL_EXACT_MEMBERSHIP');await closeFilters(copy,width);await text(page,'Synthetic Zero Bath');await text(page,'1,000 ft²');await text(page,'0 '+copy.card.ba)
 step='reversed_and_fractional_bath_validation'
 form=await openFilters(copy,width);const beforeInvalid=(await ledger()).requests.length
 await low().fill('2');await high().fill('1');await form.getByRole('button',{name:copy.dimensions.apply,exact:true}).click();await visible(form.getByRole('alert'));check(await form.getByRole('alert').innerText()===copy.dimensions.invalid,'LOCALIZED_RANGE_ERROR')
 await low().fill('0');await high().fill('');await baths().fill('2.25');await form.getByRole('button',{name:copy.dimensions.apply,exact:true}).click();await visible(form.getByRole('alert'));await negativeWindow(beforeInvalid,'INVALID_FORM_MUST_NOT_FETCH')
 step='global_reset_clears_applied_and_draft'
 await baths().fill('3');await low().fill('123')
 const beforeReset=(await ledger()).requests.length
 await page.getByRole('button',{name:copy.sidebar.clear_all_filters,exact:true}).filter({visible:true}).click()
 check(await baths().inputValue()===''&&await low().inputValue()===''&&await high().inputValue()===''&&await unit().inputValue()==='m2','GLOBAL_RESET_DRAFTS')
 const resetPair=await pair({...dimensionsAbsent,purpose:'sale',rental_period:'month',page:'1',types:null,locations:null,spatial:null,min_price:null,max_price:null},beforeReset)
 check(resetPair.list.total===26,'RESET_RESTORES_UNKNOWN_RECORD');const resetUrl=new URL(page.url());check(resetUrl.searchParams.get('campaign')==='owned'&&resetUrl.searchParams.size===1,'RESET_PRESERVES_UNRELATED_QUERY')
 await closeFilters(copy,width)
 step='unknown_area_and_pagination'
 await page.getByRole('button',{name:copy.pagination.next,exact:true}).first().click();await text(page,'Synthetic Unknown Area');await text(page,copy.dimensions.unknown_area)
 step='invalid_link_blocks_both_searches'
 const beforeBad=(await ledger()).requests.length
 await page.goto(WEB+'/search/?baths=2.25&min_area=2&max_area=1&campaign=owned',{waitUntil:'domcontentloaded'})
 const invalidAlert=page.getByRole('alert').filter({hasText:copy.dimensions.invalid_url});await visible(invalidAlert)
 await negativeWindow(beforeBad,'INVALID_LINK_MUST_NOT_FETCH')
 step='explicit_invalid_link_recovery'
 await invalidAlert.getByRole('button',{name:copy.dimensions.clear,exact:true}).click()
 const recovered=await pair({...dimensionsAbsent,purpose:'sale',rental_period:'month',page:'1'},beforeBad);check(recovered.list.total===26,'INVALID_LINK_RECOVERY_SCOPE')
 await text(page,'Synthetic Zero Bath')
 step='expanded_map_matches_current_results'
 await page.getByRole('button',{name:copy.map.open,exact:true}).click()
 const dialog=page.getByRole('dialog',{name:copy.map.title,exact:true});await visible(dialog)
 await visible(dialog.getByText(copy.map.unavailable,{exact:true}));await visible(dialog.getByRole('button',{name:/Synthetic Zero Bath/}))
 check(await dialog.getByRole('button',{name:/Synthetic Unknown Area/}).count()===0,'MAP_PANEL_USES_CURRENT_24_CARD_PAGE')
 await shot(dialog,locale+'-'+width+'-map.png')
 await dialog.getByRole('button',{name:copy.map.return_to_results,exact:true}).click();await dialog.waitFor({state:'detached'})
 const url=new URL(page.url());check(!url.searchParams.has('baths')&&!url.searchParams.has('min_area')&&!url.searchParams.has('max_area'),'RECOVERY_URL_CLEARED')
 journeys.push({locale,width,checks:['exact_dimensions','map_list_parity','zero','eight_decimal','pagination','unit_draft','validation','legacy_filters','reset','unknown_area','invalid_link_recovery','map_panel'],real_map_provider:false})
 await context.close();closed.add(context);page=null;emit('JOURNEY',{locale,width,status:'PASS'})
}
try{
 check(process.platform==='linux'&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='ilovedrrealty/iLoveDRRealty','EXACT_HOSTED_REQUIRED')
 facts=JSON.parse(await readFile('/browser-run/owned.json','utf8'));check(facts.scope==='owned-public-search-dimensions-20261215'&&/^[a-f0-9]{40}$/.test(facts.frontend),'EXACT_SOURCE_REQUIRED')
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
 for(const locale of ['en','es']){const copy=JSON.parse(await readFile('/browser-run/'+locale+'.json','utf8')).landing.search;for(const width of [390,1280])await journey(locale,width,copy)}
 stage='final';step='final_read_only_ledger';const final=await ledger();check(final.refused===0&&final.malformed===0&&final.non_get===0,'READ_ONLY_FIXTURE_BOUNDARY')
 check(contexts.length===4&&closed.size===4&&journeys.length===4&&geometries.length===4&&screenshots.length===8,'FINITE_COMPLETE_SCOPE');check(unexpected===0&&externalWrites===0&&ownedWrites===0&&pageErrors===0,'CLEAN_BROWSER_BOUNDARY')
 const result={status:'PASS',frontend:facts.frontend,locales:2,journeys,geometries,screenshots,contexts:contexts.length,closed_contexts:closed.size,unexpected_requests:unexpected,external_writes:externalWrites,owned_writes:ownedWrites,page_errors:pageErrors,blocked_external_reads:blocked,real_provider_calls:0,native_backend_connected:false,visual_review_pending:true}
 await writeFile('/synthetic-evidence/review.json',JSON.stringify(result));emit('RESULT',result)
}catch(error){let ui=null;try{if(page&&!page.isClosed())ui=await page.evaluate(()=>({path:location.pathname,dialogs:document.querySelectorAll('[role="dialog"],dialog[open]').length,forms:document.querySelectorAll('form[aria-label]').length,alerts:document.querySelectorAll('[role="alert"]').length,controls:[...document.querySelectorAll('input[type="number"]')].map(e=>({type:e.type,value:e.value.slice(0,32)})).slice(0,6),scroll:document.documentElement.scrollWidth,width:innerWidth}))}catch{}emit('FAILURE',{stage,step,reason:/^[A-Z_0-9]{1,100}$/.test(error?.message??'')?error.message:error?.name==='TimeoutError'?'BOUNDED_BROWSER_TIMEOUT':'BROWSER_ASSERTION',error_type:error?.name??'Error',ui});process.exitCode=1}
finally{for(const context of contexts)if(!closed.has(context)){await context.close().catch(()=>{});closed.add(context)}if(browser)await browser.close()}
