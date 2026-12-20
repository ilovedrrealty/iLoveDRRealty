// Actual production Next server + Vite output, strict synthetic GET API only.
import {readFile,writeFile} from 'node:fs/promises'
import {writeSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright-core'
const SITE='http://127.0.0.1:4176',DASH='http://127.0.0.1:4175',API='http://127.0.0.1:8918'
const ID='18e0b859-d0d9-4e38-bbe0-448d332735b2',INACTIVE='40000000-0000-4000-8000-000000000099'
const check=(v,r)=>{if(!v)throw Error(r)},emit=(k,v)=>writeSync(1,'RECONCILE_BROWSER_'+k+' '+JSON.stringify(v)+'\n')
const contexts=[],closed=new Set(),journeys=[],screenshots=[],geometries=[],samples=[]
const consented=new WeakSet()
const cmsSignup={en:'OWNED Join EN',es:'OWNED Registro ES'}
let facts,browser,page,stage='source',step='initial',unexpected=0,writes=0,pageErrors=0,externalNavigation=0,blocked=0
const boundary=()=>({unexpected_requests:unexpected,writes,page_errors:pageErrors,external_navigation:externalNavigation,blocked_external_reads:blocked,unknown:samples})
async function ledger(){const r=await fetch(API+'/__ci/ledger',{headers:{'X-Owned-Fixture':facts.nonce},signal:AbortSignal.timeout(3000)});check(r.status===200,'LEDGER');return r.json()}
async function until(fn,label){for(let n=0;n<160;n++){const result=await fn();if(result)return result;await new Promise(r=>setTimeout(r,50))}throw Error(label)}
function sample(request,url){if(samples.length<8)samples.push({method:request.method(),origin:url.origin,path:url.pathname,resource:request.resourceType()})}
async function capture(root,locale,width,view){
 await root.scrollIntoViewIfNeeded();const png=await root.screenshot({animations:'disabled'}),name=`${locale}-${width}-${view}.png`
 check(png.length>8000&&png.length<4*1024*1024,'PNG_BOUND');const w=png.readUInt32BE(16),h=png.readUInt32BE(20)
 check(w>0&&w<=width&&h>0&&h<=4000,'PNG_GEOMETRY');await writeFile('/synthetic-evidence/'+name,png,{flag:'wx',mode:0o600})
 screenshots.push({name,locale,width,view,png_width:w,png_height:h,bytes:png.length,sha256:createHash('sha256').update(png).digest('hex')})
}
async function geometry(locale,width,view){const g=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));check(g.width===width&&g.scroll<=width+1,'PAGE_HORIZONTAL_CONTAINMENT');geometries.push({locale,width,view,...g})}
async function consent(copy){if(consented.has(page.context()))return;const region=page.getByRole('region',{name:copy.tracking.heading,exact:true});await region.waitFor({state:'visible'});await region.getByRole('button',{name:copy.tracking.decline,exact:true}).click();consented.add(page.context())}
async function navbarCMS(locale){await page.getByRole('button',{name:cmsSignup[locale],exact:true}).waitFor({state:'visible'})}
async function contextFor(locale,width){
 const c=await browser.newContext({viewport:{width,height:844},isMobile:width===390,hasTouch:width===390,timezoneId:'UTC',serviceWorkers:'block',acceptDownloads:true});contexts.push(c);c.setDefaultTimeout(16000);c.setDefaultNavigationTimeout(20000)
 c.on('page',p=>p.on('pageerror',e=>{pageErrors++;let path='[unowned]';try{const u=new URL(p.url());if([SITE,DASH].includes(u.origin))path=u.pathname}catch{}if(samples.length<8)samples.push({locale,width,stage,step,path,error:e.name,message:String(e.message).replace(/https?:\/\/[^\s"'<>]+/g,'[url]').slice(0,300)})}))
 await c.addInitScript(locale=>{if(['http://127.0.0.1:4176','http://127.0.0.1:4175'].includes(location.origin)){localStorage.setItem('ildr_lang',locale);Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>true})}},locale)
 await c.route('**/*',async route=>{
  const r=route.request(),u=new URL(r.url()),m=r.method()
  if(u.protocol==='blob:'&&u.origin===DASH&&m==='GET')return route.continue()
  if([SITE,DASH,API].includes(u.origin)){
   if(!['GET','HEAD','OPTIONS'].includes(m)){writes++;unexpected++;sample(r,u);return route.abort('blockedbyclient')}
   return route.continue()
  }
  if(r.isNavigationRequest()){externalNavigation++;unexpected++}if(m!=='GET'){writes++;unexpected++}
  const known=u.origin==='https://fonts.googleapis.com'&&u.pathname==='/css2'||u.origin==='https://accounts.google.com'&&u.pathname==='/gsi/client'
   ||['http://code.tidio.co','https://code.tidio.co'].includes(u.origin)&&u.pathname==='/31bscsjpyxzsm0q0fxc65bs1aba5dsf1.js'&&!u.search&&!u.hash
   ||u.origin==='https://cdnjs.cloudflare.com'&&['/ajax/libs/twemoji/14.0.2/svg/1f1e9-1f1f4.svg','/ajax/libs/twemoji/14.0.2/svg/1f1e6-1f1f7.svg','/ajax/libs/twemoji/14.0.2/svg/1f1fa-1f1f8.svg'].includes(u.pathname)
   ||u.origin==='https://open.er-api.com'&&u.pathname==='/v6/latest/USD'
   ||u.origin==='https://images.unsplash.com'&&['/photo-1683336474667-420dabe065b5','/photo-1613977257363-707ba9348227','/photo-1560518883-ce09059eeffa'].includes(u.pathname)
  if(!known){unexpected++;sample(r,u)}blocked++;await route.abort('blockedbyclient')
 });return c
}
async function listMap(filters,start){return until(async()=>{const rows=(await ledger()).requests.slice(start),match=r=>Object.entries(filters).every(([k,v])=>JSON.stringify(r.query[k])===JSON.stringify([v]));const list=rows.findLast(r=>r.path==='/listings'&&match(r)),map=rows.findLast(r=>r.path==='/listings/map'&&match(r));if(!list||!map)return false;check(list.total===map.total&&JSON.stringify(list.ids)===JSON.stringify(map.ids),'LIST_MAP_PARITY');return{list,map}},'LIST_MAP_READY')}
async function search(locale,width,c){
 step='search';const filters={seller_financing:'listed',gated_community:'listed',tax_exempt:'listed',construction_status:'pre_construction',baths:'2',min_area:'500',max_area:'2000',area_unit:'sqft'}
 const params=new URLSearchParams({...filters,purpose:'sale',type:'Villa',feature:'Oceanfront'}),initialLedger=await ledger(),start=initialLedger.requests.length
 await page.goto(SITE+'/search/?'+params,{waitUntil:'domcontentloaded'});await consent(c)
 await navbarCMS(locale);check((await ledger()).settings_reads>initialLedger.settings_reads,'ACTUAL_CMS_READ_AND_SAME_LANGUAGE_COPY_UPDATE')
 const pair=await listMap(filters,start);check(pair.list.total===6&&pair.map.mapped_total===2&&pair.map.unmapped_total===4,'FULL_FILTER_MEMBERSHIP')
 if(width===390)await page.getByRole('button',{name:new RegExp('^'+c.search.filters+'(?: \\d+)?$')}).click()
 const panel=width===390?page.getByRole('dialog',{name:c.search.filters,exact:true}):page.getByRole('complementary',{name:c.search.filters,exact:true})
 const f=panel.getByRole('form',{name:c.search.facts.heading,exact:true});for(const key of ['sellerFinancing','gatedCommunity','taxBenefit'])check(await f.getByRole('combobox',{name:c.search.facts[key],exact:true}).inputValue()==='listed','FACT_CONTROLS_RESTORED')
 check(await f.getByRole('combobox',{name:c.search.facts.constructionStatus,exact:true}).inputValue()==='pre_construction','STAGE_RESTORED')
 const d=panel.getByRole('form',{name:c.search.dimensions.heading,exact:true});check(await d.getByRole('spinbutton',{name:c.search.dimensions.baths,exact:true}).inputValue()==='2','DIMENSIONS_RESTORED')
 if(width===390)await panel.getByRole('button',{name:c.search.sidebar.close,exact:true}).click()
 await page.getByRole('button',{name:c.search.map.open,exact:true}).click();const dialog=page.getByRole('dialog',{name:c.search.map.title,exact:true}),root=dialog.getByTestId('search-area-overview-map')
 await root.waitFor({state:'visible'});check(await root.getAttribute('data-reason')==='missing-key','TRUTHFUL_FALLBACK')
 const canvas=root.getByTestId('area-overview-canvas'),initial=await canvas.getAttribute('data-view-west'),before=(await ledger()).requests.length,url=page.url()
 await root.getByRole('button',{name:c.search.map.overview_zoom_in,exact:true}).click();await until(async()=>await canvas.getAttribute('data-view-west')!==initial,'ZOOM_CHANGES_VIEW')
 await canvas.focus();const east=await canvas.getAttribute('data-view-east');await page.keyboard.press('ArrowRight');await until(async()=>await canvas.getAttribute('data-view-east')!==east,'KEYBOARD_PAN_CHANGES_VIEW')
 await root.getByRole('button',{name:c.search.map.overview_reset,exact:true}).click();await until(async()=>await canvas.getAttribute('data-view-west')===initial,'RESET_LOCAL_VIEW')
 check((await ledger()).requests.length===before&&page.url()===url,'PAN_ZOOM_NO_FILTER_DISPATCH')
 const text=await root.innerText();for(const coordinate of ['18.8765432','-69.9876543','19.2345678','-70.1234567'])check(!text.includes(coordinate),'NO_POINT_COORDINATE_DISCLOSURE')
 await capture(root,locale,width,'map');await geometry(locale,width,'search')
 const choice=root.getByTestId('area-overview-area-choice').filter({hasText:'Cabarete'}).first(),areaStart=(await ledger()).requests.length
 await choice.click();await listMap({...filters,locations:'Cabarete'},areaStart)
 check(new URL(page.url()).searchParams.getAll('location').includes('Cabarete'),'EXPLICIT_AREA_CHOICE')
 await dialog.getByRole('button',{name:c.search.map.return_to_results,exact:true}).click()
 return['search_facts_dimensions','list_map_parity','map_aggregate_fallback','pan_zoom_keyboard_local','coordinate_privacy','explicit_area_selection']
}
async function guide(locale,width,c){
 step='buyer_guide';await page.goto(SITE+'/buying/',{waitUntil:'domcontentloaded'});await consent(c)
 const hero=page.locator('#buying-title');await hero.waitFor({state:'visible'});check((await hero.innerText()).length>15,'GUIDE_HERO_PRESENT')
 const intro=page.locator('#buyer-guide');check(await intro.locator('nav a[href^="#buying-"]').count()===6,'GUIDE_SIX_SECTION_NAV')
 for(const id of ['buying-roadmap','buying-due-diligence','buying-budget','buying-negotiation','buying-property-checks','buying-closing'])check(await page.locator('#'+id).count()===1,'GUIDE_COMPLETE_SECTIONS')
 check((await page.locator('body').innerText()).includes('CONFOTUR'),'DR_GUIDE_VOCABULARY');await intro.locator('a[href="#buying-due-diligence"]').click();check(new URL(page.url()).hash==='#buying-due-diligence','GUIDE_ANCHOR_WORKS')
 await capture(intro,locale,width,'guide');await geometry(locale,width,'buying');return['complete_buyer_guide','guide_anchor_navigation','guide_geometry']
}
async function contact(locale,width,c,allCopies){
 step='contact';await page.goto(SITE+'/contact/?type=sell',{waitUntil:'domcontentloaded'});await consent(c)
 async function card(language){
  const copy=allCopies[language].landing.contact,heading=page.getByRole('heading',{level:3,name:copy.form.heading,exact:true})
  await heading.waitFor({state:'visible'});check(await heading.count()===1,'ONE_VISIBLE_NAMED_CONTACT_CARD')
  const root=heading.locator('..'),controls={interest:root.locator('select').filter({has:page.locator('option[value="Selling my property"]')}),name:root.getByPlaceholder(copy.form.name_placeholder,{exact:true}),message:root.locator('textarea'),consent:root.getByRole('checkbox')}
  check(await root.isVisible(),'VISIBLE_CONTACT_CARD')
  for(const [key,control] of Object.entries(controls))check(await control.count()===1&&await control.isVisible(),'ONE_VISIBLE_CONTACT_CONTROL_'+key.toUpperCase())
  return controls
 }
 let currentCard=await card(locale)
 await until(async()=>await currentCard.interest.inputValue()==='Selling my property','SELLER_QUERY_ALIGNS_FORM_INTEREST')
 await navbarCMS(locale)
 const draftName='Owned retained contact draft',draftMessage='OWNED_CONTACT_DRAFT_REMAINS',contactURL=page.url()
 await currentCard.name.fill(draftName)
 await currentCard.message.fill(draftMessage)
 let currentLocale=locale
 for(const target of [locale==='en'?'es':'en',locale]){
  step='contact_language_'+target
  const current=allCopies[currentLocale].landing,next=allCopies[target].landing
  let languageLinks=page.getByRole('link',{name:target.toUpperCase(),exact:true})
  if(width===390){await page.getByRole('button',{name:current.common.nav.open_menu,exact:true}).click();languageLinks=page.locator('#main-mobile-navigation').getByRole('link',{name:target.toUpperCase(),exact:true})}
  await languageLinks.click()
  currentCard=await card(target)
  await navbarCMS(target)
  if(width===390)await page.getByRole('button',{name:next.common.nav.close_menu,exact:true}).click()
  check(await currentCard.name.inputValue()===draftName&&await currentCard.message.inputValue()===draftMessage&&await currentCard.interest.inputValue()==='Selling my property','LANGUAGE_CHANGE_RETAINS_CONTACT_DRAFT')
  check(await currentCard.consent.isChecked()===false&&page.url()===contactURL,'LANGUAGE_CHANGE_NO_CONSENT_OR_NAVIGATION')
  currentLocale=target
 }
 await geometry(locale,width,'contact')
 step='contact_actions'
 for(const id of ['whatsapp','call','directions']){
  const link=page.getByRole('link',{name:new RegExp('^'+c.contact.actions[id].action.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+' · ')})
  check(await link.count()===1,'CONTACT_NAMED_ACTION');const href=await link.getAttribute('href')
  if(id==='call')check(href==='tel:+18096108094','CONTACT_PHONE')
  if(id==='whatsapp'){const u=new URL(href);check(u.origin==='https://wa.me'&&u.pathname==='/18096108094'&&u.searchParams.get('text')===c.contact.actions.whatsapp.draft,'CONTACT_UNSENT_WHATSAPP')}
  if(id==='directions'){const u=new URL(href);check(u.origin==='https://www.google.com'&&u.searchParams.get('query')==='Hotel Kaoba, Cabarete, Dominican Republic','CONTACT_MEETING_POINT')}
  await link.focus();check(await link.evaluate(e=>document.activeElement===e),'CONTACT_KEYBOARD_FOCUS')
 }
 check(page.url()===SITE+'/contact/?type=sell','CONTACT_NO_SEND_OR_NAVIGATION');return['seller_query_form_alignment','contact_draft_language_retention','approved_contact_actions','contact_keyboard_without_send']
}
async function location(locale,c){
 step='seo_location';const path=locale==='es'?'/es/bienes-raices/cabarete/':'/real-estate/cabarete/'
 await page.goto(SITE+path,{waitUntil:'domcontentloaded'});await consent(c);await page.locator('main h1').waitFor({state:'visible'})
 check(await page.locator('link[rel="canonical"]').getAttribute('href')==='https://ilovedrrealty.com'+path,'SSR_CANONICAL')
 for(const [language,route]of[['en','/real-estate/cabarete/'],['es','/es/bienes-raices/cabarete/']])check(await page.locator('link[rel="alternate"][hreflang="'+language+'"]').getAttribute('href')==='https://ilovedrrealty.com'+route,'SSR_RECIPROCAL_HREFLANG')
 if(locale==='es')check(await page.locator('html').getAttribute('lang')==='es','HYDRATED_SPANISH_HTML')
 return['SSR_canonical_hreflang','hydrated_Spanish_html']
}
async function directory(locale,width,c){
 step='dashboard_directory';await page.goto(DASH+'/professional-directory?workspace=realtor',{waitUntil:'domcontentloaded'})
 const root=page.getByTestId('professional-directory'),copy=c.professionals
 async function loaded(filter,count){await until(async()=>{const rows=(await ledger()).professional_reads;return await root.getByTestId('professional-directory-card').count()===count&&rows.findLast(r=>r.kind==='list')?.channel===filter&&rows.findLast(r=>r.kind==='map')?.channel===filter},'DIRECTORY_LIST_MAP_READY')}
 await loaded('',5);const detail=root.locator('form > details');if(!await detail.evaluate(e=>e.open))await detail.locator('summary').first().click()
 const channel=root.getByRole('combobox',{name:copy.contact_channel.label,exact:true}),before=(await ledger()).professional_reads.length
 await channel.selectOption('email');await new Promise(r=>setTimeout(r,350));check((await ledger()).professional_reads.length===before,'DIRECTORY_DRAFT_NOT_APPLIED')
 await root.locator('form').getByRole('button',{name:copy.directory_search.apply,exact:true}).click();await loaded('email',2);check(new URL(page.url()).searchParams.get('contact_channel')==='email','DIRECTORY_APPLIED_URL')
 const e=copy.contact_export,name='Synthetic Email One';await root.getByRole('checkbox',{name:e.select_contact.replace('{{name}}',name),exact:true}).check();await root.getByRole('button',{name:e.open,exact:true}).click()
 const dialog=page.getByRole('dialog',{name:e.title,exact:true});await dialog.waitFor({state:'visible'})
 const event=page.waitForEvent('download');await dialog.getByRole('button',{name:e.download,exact:true}).click();const file=await event,stream=await file.createReadStream();check(stream,'CSV_STREAM')
 const chunks=[];let bytes=0;for await(const part of stream){bytes+=part.length;check(bytes<250000,'CSV_BOUND');chunks.push(part)}const text=Buffer.concat(chunks).toString('utf8')
 check(text.includes(name)&&text.includes('one@synthetic.example')&&!text.includes('PRIVATE_')&&!text.includes('Synthetic Phone Only'),'CSV_SELECTED_PUBLIC_PROJECTION');await file.delete()
 await geometry(locale,width,'directory');return['compiled_dashboard_contact_filter','draft_apply_list_map_parity','selected_public_CSV']
}
async function seoRuntime(){
 const get=async path=>{const r=await fetch(SITE+path,{signal:AbortSignal.timeout(20000)});const text=await r.text();check(text.length<4*1024*1024,'SSR_RESPONSE_BOUND');return{status:r.status,text}}
 const robots=await get('/robots.txt');check(robots.status===200&&robots.text.includes('Allow: /')&&robots.text.includes('Disallow: /admin/')&&!/^Disallow: \/\s*$/m.test(robots.text),'SSR_ROBOTS')
 const sitemap=await get('/sitemap.xml');check(sitemap.status===200&&sitemap.text.includes('https://ilovedrrealty.com/listing/'+ID+'/')&&sitemap.text.includes('/real-estate/cabarete/')&&!sitemap.text.includes(INACTIVE)&&!sitemap.text.includes('/signup/'),'SSR_PUBLIC_SITEMAP')
 const structured=text=>[...text.matchAll(/<script\b(?=[^>]*type="application\/ld\+json")[^>]*>([\s\S]*?)<\/script>/g)].map(match=>JSON.parse(match[1]))
 const listing=await get('/listing/'+ID+'/');check(listing.status===200&&listing.text.includes('https://ilovedrrealty.com/listing/'+ID+'/')&&/<h1\b[^>]*>\s*Synthetic Cabarete Area One\s*<\/h1>/.test(listing.text)&&listing.text.includes('A bright synthetic villa with a garden and private pool.'),'SSR_PUBLIC_LISTING')
 const publicData=structured(listing.text),product=publicData.find(row=>row['@type']==='Product'),crumbs=publicData.find(row=>row['@type']==='BreadcrumbList')
 check(product?.name==='Synthetic Cabarete Area One'&&product.address?.addressLocality==='Cabarete'&&Array.isArray(crumbs?.itemListElement)&&crumbs.itemListElement.at(-1)?.name==='Synthetic Cabarete Area One','SSR_PUBLIC_JSONLD')
 const revision=(text,kind)=>{const match=text.match(new RegExp('OWNED_'+kind+'_SNAPSHOT_([0-9]+)'));check(match&&Number(match[1])>=1&&Number(match[1])<=1000,'OWNED_SNAPSHOT_MARKER');return Number(match[1])}
 const again=await get('/listing/'+ID+'/'),againProduct=structured(again.text).find(row=>row['@type']==='Product')
 check(again.status===200&&againProduct?.name===product.name&&/<h1\b[^>]*>\s*Synthetic Cabarete Area One\s*<\/h1>/.test(again.text),'SSR_SAME_PROPERTY_IDENTITY')
 const freshProperty=[revision(product.description,'PROPERTY'),revision(againProduct.description,'PROPERTY')];check(freshProperty[0]!==freshProperty[1],'SSR_PROPERTY_FRESH_PER_REQUEST')
 const hidden=await get('/listing/40000000-0000-4000-8000-000000000098/');check(hidden.status===200&&!hidden.text.includes('PRIVATE_TITLE_CANARY')&&!hidden.text.includes('PRIVATE_STREET_CANARY')&&!hidden.text.includes('PRIVATE_DESCRIPTION_CANARY')&&/<h1\b[^>]*>\s*Villa\s*<\/h1>/.test(hidden.text),'SSR_HIDDEN_IDENTITY')
 const hiddenProduct=structured(hidden.text).find(row=>row['@type']==='Product');check(hiddenProduct?.name==='Villa'&&!Object.hasOwn(hiddenProduct,'address')&&/<meta\b(?=[^>]*name="robots")(?=[^>]*content="[^"]*\bnoindex\b)[^>]*>/.test(hidden.text),'SSR_HIDDEN_JSONLD_NOINDEX')
 const missing=await get('/listing/'+INACTIVE+'/');check(missing.status===404,'SSR_INACTIVE_404')
 const pages={en:await get('/real-estate/cabarete/'),es:await get('/es/bienes-raices/cabarete/')},paths={en:'/real-estate/cabarete/',es:'/es/bienes-raices/cabarete/'}
 const freshness={property:freshProperty}
 for(const language of ['en','es']){const {status,text}=pages[language];check(status===200,'SSR_LOCATION_STATUS');check(text.includes('rel="canonical" href="https://ilovedrrealty.com'+paths[language]+'"'),'SSR_LOCATION_CANONICAL');for(const target of ['en','es'])check(text.includes('hrefLang="'+target+'" href="https://ilovedrrealty.com'+paths[target]+'"')||text.includes('hreflang="'+target+'" href="https://ilovedrrealty.com'+paths[target]+'"'),'SSR_LOCATION_HREFLANG');const next=await get(paths[language]);check(next.status===200,'SSR_LOCATION_SECOND_STATUS');const snapshots=[revision(text,'LOCATION'),revision(next.text,'LOCATION')];check(snapshots[0]!==snapshots[1],'SSR_LOCATION_FRESH_PER_REQUEST');freshness['location_'+language]=snapshots}
 const initialLang=pages.es.text.match(/<html\b[^>]*\blang="([^"]+)"/)?.[1]??null;check(['en','es'].includes(initialLang),'INITIAL_HTML_LANGUAGE_OBSERVED')
 return{robots:true,sitemap_active_only:true,listing_server_HTML:true,hidden_identity_metadata_JSONLD:true,inactive_404:true,location_metadata_HTTP:true,spanish_initial_html_lang:initialLang,freshness,loaded_Detail_not_tested:true}
}
try{
 check(process.platform==='linux'&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='ilovedrrealty/iLoveDRRealty','HOSTED_ONLY');facts=JSON.parse(await readFile('/browser-run/owned.json','utf8'));check(facts.scope==='owned-seo-release-reconcile-20261219','SOURCE')
 const seo=await seoRuntime();browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
 const allCopies=Object.fromEntries(await Promise.all(['en','es'].map(async locale=>[locale,JSON.parse(await readFile('/browser-run/'+locale+'.json','utf8'))])))
 for(const locale of ['en','es']){const copies=allCopies[locale];for(const width of [390,1280]){
  stage=locale+'_'+width;const errorBefore=pageErrors,context=await contextFor(locale,width);page=await context.newPage();const c=copies.landing
  await page.addLocatorHandler(page.getByRole('dialog',{name:c.lead_capture.heading,exact:true}),async dialog=>{await dialog.getByRole('button',{name:c.lead_capture.close,exact:true}).click()},{times:8})
  const checks=[...await search(locale,width,c),...await guide(locale,width,c),...await contact(locale,width,c,allCopies),...await location(locale,c),...await directory(locale,width,copies.dashboard)]
  journeys.push({locale,width,checks,cms_copy_updated:true,contact_draft_retained:true,form_submissions:0,real_messages:0});await context.close();closed.add(context);page=null;emit('JOURNEY',{locale,width,functional_checks:'PASS',checks_completed:checks.length,page_errors_seen:pageErrors-errorBefore})
 }}
 const end=await ledger();check(end.refused===0&&end.malformed===0&&end.non_get===0,'FIXTURE_STRICT_BOUNDARY');check(unexpected===0&&writes===0&&pageErrors===0&&externalNavigation===0,'BROWSER_STRICT_BOUNDARY');check(contexts.length===4&&closed.size===4&&journeys.length===4&&screenshots.length===8&&geometries.length===16,'FINITE_SCOPE')
 const result={status:'PASS',frontend:facts.frontend,contexts:4,closed_contexts:4,journeys,screenshots,geometries,seo,SSR_Next:true,compiled_dashboard:true,native_backend_connected:false,real_provider_calls:0,visual_review_pending:true,boundary:boundary()}
 await writeFile('/synthetic-evidence/review.json',JSON.stringify(result),{flag:'wx',mode:0o600});emit('RESULT',result)
}catch(e){emit('FAILURE',{stage,step,name:e.name,message:String(e.message).slice(0,700),boundary:boundary()});process.exitCode=1}
finally{for(const c of contexts)if(!closed.has(c)){await c.close().catch(()=>{});closed.add(c)}if(browser)await browser.close();emit('BOUNDARY',boundary())}
