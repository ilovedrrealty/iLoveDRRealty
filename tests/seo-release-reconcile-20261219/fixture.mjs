// Strict owned loopback reads only. No backend, accounts, DB, auth secrets or providers.
import { createServer } from 'node:http'
import { createReadStream, writeSync } from 'node:fs'
import { lstat, readFile, realpath } from 'node:fs/promises'
import { extname, join, relative, isAbsolute, sep } from 'node:path'
const check=(value,reason='owned_fixture_refused')=>{if(!value)throw Error(reason)}
check(process.platform==='linux' && process.env.GITHUB_ACTIONS==='true' && process.env.GITHUB_REPOSITORY==='ilovedrrealty/iLoveDRRealty')
const facts=JSON.parse(await readFile('/browser-run/owned.json','utf8'))
check(facts.scope==='owned-seo-release-reconcile-20261219' && /^[a-f0-9]{32}$/.test(facts.nonce))
const ID='18e0b859-d0d9-4e38-bbe0-448d332735b2'
const fixture = { id: ID, title: 'OWNED Cabarete Villa', description: 'A bright synthetic villa with a garden and private pool.',
  description_es: 'Una villa de prueba luminosa con jard\u00edn y piscina privada.', type: 'villa', transaction: 'both', status: 'active',
  price: 100000, currency: 'USD', price_per_month: 1000, price_per_day: 90, location: 'Cabarete, Puerto Plata',
  location_precision: 'area', location_verified: false, latitude: null, longitude: null,
  bedrooms: 3, bathrooms: 2.5, area_sqft: 2000, lot_size_sqft: 4000, roi: 12.5,
  seller_financing: false, hoa: true, hoa_fee: 0, association_fee: null, tax_exempt: false, gated_community: true,
  construction_status: 'completed', year_built: 2020, features: ['Private pool', 'Garden', 'Solar-ready roof'],
  images: ['https://property-photos.example.com/cover.jpg', 'https://property-photos.example.com/garden.jpg'], maps_url: null, tag: null, tags: [], video_links: [],
  tour_3d_url: null, utilities: null, included_utilities: [], deposit_policy: null, room_photo_tour: null,
  submitted_by_name: null, submitted_by_email: null, is_deal: false, deal_discount_value: null, deal_discount_type: 'pct',
  created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }

const declared=[
 {title:'Synthetic Cabarete Area One',location:'Cabarete'},
 {title:'Synthetic Cabarete Area Two',location:'Cabarete'},
 {title:'Synthetic Sosua Area',location:'Sos\u00faa'},
 {title:'Synthetic Unknown Area',location:'Unknown synthetic area'},
 {title:'Synthetic Saved Cabarete',location:'Cabarete',latitude:18.8765432,longitude:-69.9876543},
 {title:'Synthetic Saved Sosua',location:'Sos\u00faa',latitude:19.2345678,longitude:-70.1234567},
 {title:'Synthetic Saved Completed',location:'Cabarete',latitude:19.3141592,longitude:-70.2718281,construction_status:'completed'},
]
const inventory=declared.map((row,index)=>({...fixture,id:index===0?ID:'30000000-0000-4000-8000-'+String(index).padStart(12,'0'),
 title:row.title,transaction:'both',price:100000,currency:'USD',price_per_month:1000,price_per_day:90,
 bathrooms:2.5,area_sqft:1000,latitude:null,longitude:null,seller_financing:true,gated_community:true,tax_exempt:true,
 construction_status:'pre_construction',features:['Oceanfront'],images:[],...row}))
const professionalId=n=>'61000000-0000-4000-8000-'+String(n).padStart(12,'0')
const base={contact_name:'Synthetic business contact',category_ids:['property_law'],provider_kind_ids:[],property_class_ids:[],work_scope_ids:[],custom_services:[],service_area_ids:['sosua'],descriptions:{en:'Synthetic public business description.',es:'Descripción pública sintética.'},languages:['en','es'],public_phone:'',public_email:'',public_whatsapp:'',website_url:'',photo_url:'',google_profile_url:'',google_maps_embed_url:'',approved_at:'2026-12-15T00:00:00Z'}
const records=[
 {...base,id:professionalId(1),business_name:'Synthetic Email One',public_phone:'+18095550101',public_email:'one@synthetic.example'},
 {...base,id:professionalId(2),business_name:'Synthetic Phone Only',public_phone:'+18095550102'},
 {...base,id:professionalId(3),business_name:'Synthetic Email Two',public_email:'two@synthetic.example',website_url:'https://example.com/'},
 {...base,id:professionalId(4),business_name:'Synthetic WhatsApp National',public_whatsapp:'+18095550104',service_area_ids:['nationwide']},
 {...base,id:professionalId(5),business_name:'Synthetic Legacy None',public_phone:'invalid',public_email:'invalid',website_url:'http://example.com/'},
]
const options={categories:[{id:'property_law',label:{en:'Property law',es:'Derecho inmobiliario'}}],areas:[{id:'sosua',label:{en:'Sosúa',es:'Sosúa'}},{id:'nationwide',label:{en:'Nationwide',es:'Todo el país'}}],languages:[{id:'en',label:{en:'English',es:'Inglés'}},{id:'es',label:{en:'Spanish',es:'Español'}}],provider_kinds:[],property_classes:[],work_scopes:[]}
const asset=/^\/assets\/[A-Za-z0-9_.-]+\.(js|css|png|svg|webp|woff2)$/
function matching(channel){return records.filter(r=>channel===''||channel==='email'&&!!r.public_email.includes('@')||channel==='phone'&&r.public_phone.startsWith('+')||channel==='whatsapp'&&r.public_whatsapp.startsWith('+')||channel==='website'&&r.website_url.startsWith('https://')||channel==='no_contact'&&r.id===professionalId(5))}
function mapFor(items){const mapped=items.filter(r=>r.service_area_ids.includes('sosua')).length;return{total:items.length,mapped_total:mapped,unmapped_total:items.length-mapped,complete:true,areas:mapped?[{area_key:'DO:sosua',label:'Sosúa',latitude:19.75,longitude:-70.52,reference_country_code:'DO',precision:'area_reference',purpose:'service_area',source_kind:'existing_area_catalog',source_reference:'apps/landing/src/data/searchData.ts@7ec86e649fa1830fa159274759e22212035469bb',area_kind:'popular_locality',record_count:mapped}]:[],catalog:{id:'existing-dr-area-references-v1',reference_country_code:'DO',source_reference:'apps/landing/src/data/searchData.ts@7ec86e649fa1830fa159274759e22212035469bb',purpose:'approximate_area_references'}}}

let mapErrorResponses=0
let propertySnapshot=0,locationSnapshot=0
let settingsReads=0
let stopping=false,refused=0,malformed=0,reads=0,non_get=0
const requests=[]
const professionalReads=[],detailReads=[]; const snapshot=()=>({refused,malformed,reads,non_get,requests,settings_reads:settingsReads,professional_reads:professionalReads,detail_reads:detailReads,map_error_responses:mapErrorResponses})
function json(res,status,value){const raw=Buffer.from(JSON.stringify(value));res.writeHead(status,{'Content-Type':'application/json','Content-Length':raw.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(raw)}
function decimal(value){check(/^[0-9]{1,10}(?:\.[0-9]{1,8})?$/.test(value));const[w,f='']=value.split('.');return BigInt(w)*100000000n+BigInt(f.padEnd(8,'0'))}
function matched(params){
 const positive=['seller_financing','gated_community','tax_exempt']
 for(const key of [...positive,'construction_status']){check(params.getAll(key).length<=1);check(key==='construction_status'?['','pre_construction','under_construction','completed'].includes(params.get(key)??''):['','listed'].includes(params.get(key)??''))}
 for(const key of params.keys())check(![...positive,'construction_status'].some(name=>key.startsWith(name+'[')))
 const unit=params.get('area_unit')??'m2',b=params.get('baths'),min=params.get('min_area'),max=params.get('max_area')
 check(['m2','sqft'].includes(unit));for(const key of ['baths','min_area','max_area','area_unit'])check(params.getAll(key).length<=1)
 if(b!==null)check(decimal(b)<=9950000000n&&decimal(b)%50000000n===0n)
 if(min!==null)decimal(min);if(max!==null)decimal(max);if(min!==null&&max!==null)check(decimal(min)<=decimal(max))
 return inventory.filter(row=>{
  if(params.getAll('locations').length&&!params.getAll('locations').includes(row.location))return false
  if(params.getAll('types').length&&!params.getAll('types').includes(row.type))return false
  if(positive.some(key=>params.get(key)==='listed'&&row[key]!==true))return false
  if(params.get('construction_status')&&row.construction_status!==params.get('construction_status'))return false
  if(params.getAll('features').some(value=>!row.features.includes(value)))return false
  if(b!==null&&BigInt(row.bathrooms*2)*50000000n<decimal(b))return false
  if(min!==null||max!==null){const size=BigInt(row.area_sqft)*(unit==='sqft'?100000000n:9290304n);if(min!==null&&size<decimal(min)||max!==null&&size>decimal(max))return false}
  const price=params.get('purpose')==='rent'?(params.get('rental_period')==='day'?row.price_per_day:row.price_per_month):row.price
  if(params.has('min_price')&&price<Number(params.get('min_price'))||params.has('max_price')&&price>Number(params.get('max_price')))return false
  if(params.has('spatial')){check(params.get('spatial')==='radius,19.75,-70.4,500');if(row.latitude===null)return false}
  return true
 })
}
const api=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1:8918'),p=u.pathname,m=req.method
 const origin=req.headers.origin;if(['http://127.0.0.1:4176','http://127.0.0.1:4175'].includes(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Credentials','true');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS')}
 if(m==='OPTIONS'){res.writeHead(204).end();return}
 if(m!=='GET'){non_get++;json(res,405,{detail:'reads_only'});return}
 if(p==='/__ci/ledger'){check(req.headers['x-owned-fixture']===facts.nonce);json(res,200,snapshot());return}
 reads++;check(reads<=2000)
 if(p==='/health'){json(res,200,{owned:true});return}
 if(p==='/auth/me'){if(origin==='http://127.0.0.1:4175')json(res,200,{id:professionalId(99),user_code:9100,email:'synthetic@example.invalid',role:'realtor',display_name:'Synthetic Realtor',email_verified:true,status:'active'});else json(res,401,{detail:'Not authenticated'});return}
 if(p==='/site/settings'){settingsReads++;json(res,200,{version:0,settings:{translations:{en:{common:{'auth.signup':'OWNED Join EN'}},es:{common:{'auth.signup':'OWNED Registro ES'}}}}});return}
 if(p==='/site/editorial'||p.startsWith('/site/editorial/')){json(res,404,{detail:'Not found'});return}
 if(p==='/saved-homes/mine'){json(res,401,{detail:'Not authenticated'});return}

 if(p==='/messaging/unread'){json(res,200,{conversations:0,entries:0});return}
 if(p==='/professionals/options'){json(res,200,options);return}
 if(p==='/professionals'||p==='/professionals/map'){
  const known=['q','category','area','language','provider_kind','property_class','work_scope','map_area','location_status','limit','offset','contact_channel']
  check([...u.searchParams.keys()].every(k=>known.includes(k)));check(u.searchParams.getAll('contact_channel').length<=1)
  const channel=u.searchParams.get('contact_channel')??'';check(['','phone','email','whatsapp','website','no_contact'].includes(channel))
  for(const key of known.filter(k=>!['limit','offset','contact_channel'].includes(k)))check(!u.searchParams.get(key))
  const items=matching(channel),kind=p.endsWith('/map')?'map':'list',offset=Number(u.searchParams.get('offset')??0),limit=Number(u.searchParams.get('limit')??24)
  check(Number.isSafeInteger(offset)&&offset>=0&&Number.isSafeInteger(limit)&&limit>=1&&limit<=50)
  professionalReads.push({kind,channel,total:items.length,offset,limit})
  json(res,200,kind==='map'?mapFor(items):{items:items.slice(offset,offset+limit),total:items.length,limit,offset});return
 }
 if(p.startsWith('/professionals/')){
  const id=p.slice('/professionals/'.length),record=records.find(r=>r.id===id);check(record)
  professionalReads.push({kind:'detail',id});json(res,200,{...record,owner:{email:'PRIVATE_OWNER_CANARY'},draft:{public_email:'PRIVATE_DRAFT_CANARY'}});return
 }

 if(p==='/listings/filter-options'){json(res,200,{locations:[{value:'Cabarete',count:4},{value:'Sos\u00faa',count:2},{value:'Unknown synthetic area',count:1}],types:[{value:'villa',count:7}]});return}
 if(p==='/listings/40000000-0000-4000-8000-000000000098'){detailReads.push({id:'40000000-0000-4000-8000-000000000098',status:200});json(res,200,{...fixture,id:'40000000-0000-4000-8000-000000000098',location_precision:'hidden',title:'PRIVATE_TITLE_CANARY',location:'PRIVATE_STREET_CANARY',description:'PRIVATE_DESCRIPTION_CANARY',images:[]});return}
 if(/^\/listings\/[a-f0-9-]{36}$/.test(p)){let row=inventory.find(item=>item.id===p.slice('/listings/'.length));detailReads.push({id:p.slice('/listings/'.length),status:row?200:404});check(detailReads.length<=1000);if(row?.id===ID){propertySnapshot++;check(propertySnapshot<=1000);row={...row,description:row.description+' OWNED_PROPERTY_SNAPSHOT_'+propertySnapshot}}json(res,row?200:404,row??{detail:'Not found'});return}
 if(p==='/listings/40000000-0000-4000-8000-000000000099'){json(res,404,{detail:'Not found'});return}
 if(p==='/stats/platform'){json(res,200,{active_listings:7,total_value:700000,realtors:1,registered_users:1});return}
 if(p==='/listings/deal'){json(res,200,[]);return}
 if(p==='/listings'||p==='/listings/map'){
  check(requests.length<500);const params=u.searchParams,all=Object.fromEntries([...new Set(params.keys())].map(k=>[k,params.getAll(k)]))
  const allowed=['page','page_size','purpose','type','types','region','locations','min_price','max_price','beds','baths','min_area','max_area','area_unit','min_roi','features','sort','exclude_ids','include_aggregates','price_currency','usd_to_dop','rental_period','spatial','limit','south','north','west','east','seller_financing','gated_community','tax_exempt','construction_status']
  check([...params.keys()].every(key=>allowed.includes(key)))
  if(params.get('page_size')==='12'){const selected=inventory.filter(row=>!params.getAll('locations').length||params.getAll('locations').includes(row.location));locationSnapshot++;check(locationSnapshot<=1000);json(res,200,{items:selected.slice(0,12).map(row=>({...row,title:row.title+' OWNED_LOCATION_SNAPSHOT_'+locationSnapshot})),total:selected.length,page:1,page_size:12});return}
  if(params.get('page_size')==='60'){json(res,200,{items:[inventory[0]],total:1,page:1,page_size:60});return}
  if(params.get('page_size')==='3'){matched(params);json(res,200,{items:[],total:0,page:1,page_size:3,median_price:null,avg_roi:null});return}
  const rows=matched(params),total=rows.length
  requests.push({path:p,query:all,total,ids:rows.map(row=>row.id),mapped_total:rows.filter(row=>row.latitude!==null).length,unmapped_total:rows.filter(row=>row.latitude===null).length})
  const withoutSpatial=new URLSearchParams(params);withoutSpatial.delete('spatial')
  const spatial=params.has('spatial')?{spatial_excluded_unlocated:matched(withoutSpatial).length-total}:{}
  if(p==='/listings/map'){
   if(params.get('construction_status')==='under_construction'){
    mapErrorResponses++;await new Promise(resolve=>setTimeout(resolve,1000));json(res,503,{detail:'owned_synthetic_map_inventory_error'});return
   }
   const items=rows.filter(row=>row.latitude!==null).map(row=>({id:row.id,title:row.title,location:row.location,latitude:row.latitude,longitude:row.longitude,
    price:params.get('purpose')==='rent'?90:100000,currency:'USD',transaction:params.get('purpose')==='rent'?'rent':'sale',price_period:params.get('purpose')==='rent'?'day':null}))
   const unknown=rows.filter(row=>row.latitude===null),groups=new Map()
   for(const row of unknown)groups.set(row.location,(groups.get(row.location)??0)+1)
   const areas=params.has('spatial')?[]:[...groups].map(([location,count])=>({location,count}))
   Object.assign(requests.at(-1),{areas,returned:Math.min(items.length,1),limit:1,truncated:items.length>1,spatial_excluded_unlocated:spatial.spatial_excluded_unlocated??0})
   json(res,200,{items:items.slice(0,1),total,mapped_total:items.length,unmapped_total:unknown.length,areas,ungrouped_total:0,
    viewport_total:items.length,returned:Math.min(items.length,1),limit:1,truncated:items.length>1,
    bounds:items.length?{south:11.234567,north:22.345678,west:-84.456789,east:-64.567891}:null,...spatial});return
  }
  const page=Number(params.get('page')??1),size=Number(params.get('page_size')??24)
  check(Number.isInteger(page)&&page>=1&&size===24)
  json(res,200,{items:rows.slice((page-1)*size,page*size).map(row=>({...row,search_price:params.get('purpose')==='rent'?90:100000,search_price_currency:'USD',search_price_period:params.get('purpose')==='rent'?'day':null})),total,page,page_size:size,median_price:100000,avg_roi:12.5,...spatial});return
 }
 refused++;json(res,404,{detail:'owned_route_refused'})
}catch{malformed++;json(res,400,{detail:'owned_fixture_refused'})}})
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.txt':'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.wasm': 'application/wasm' }
async function staticServer(root, port, spa = false) {
  const server = createServer(async (req, res) => {
    try {
      check(['GET', 'HEAD'].includes(req.method))
      const url = new URL(req.url, 'http://127.0.0.1:' + port), name = decodeURIComponent(url.pathname)
      check(name.startsWith('/') && !name.startsWith('//') && !name.includes('\\') && !name.includes('\0') && !name.split('/').some(part => part === '..' || part === '.'))
      const base=root
      let file=join(base,name.slice(1))
      try { if ((await lstat(file)).isDirectory()) file = join(file, 'index.html') }
      catch { if (spa && !extname(file)) file = join(root, 'index.html'); else throw Error() }
      const resolved = await realpath(file), delta = relative(base, resolved)
      check(!isAbsolute(delta) && delta !== '..' && !delta.startsWith('..' + sep))
      const stat = await lstat(resolved); check(stat.isFile() && !stat.isSymbolicLink())
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': stat.size })
      if (req.method === 'HEAD') res.end(); else createReadStream(resolved).on('error', () => res.destroy()).pipe(res)
    } catch { res.writeHead(404).end() }
  })
  await new Promise(resolve => server.listen(port, '127.0.0.1', resolve)); return server
}

const servers=[api,await staticServer('/work/apps/dashboard/dist',4175,true)]
await new Promise(resolve=>api.listen(8918,'127.0.0.1',resolve))
const stop=async()=>{if(stopping)return;stopping=true;await Promise.all(servers.map(s=>new Promise(resolve=>{s.close(resolve);s.closeIdleConnections()})));const clean=refused===0&&malformed===0&&non_get===0;writeSync(1,'RECONCILE_FIXTURE_RESULT '+JSON.stringify({status:clean?'PASS':'FAIL',refused,malformed,non_get,reads,requests:requests.length,map_error_responses:mapErrorResponses,real_backend:false,real_provider:false})+'\n');process.exit(clean?0:1)}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,stop)
process.on('uncaughtException',()=>{writeSync(1,'RECONCILE_FIXTURE_FAILURE\n');process.exit(1)})
process.on('unhandledRejection',()=>{writeSync(1,'RECONCILE_FIXTURE_FAILURE\n');process.exit(1)})
