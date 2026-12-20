// Strict owned loopback reads only. No backend, accounts, DB, auth secrets or providers.
import { createServer } from 'node:http'
import { createReadStream, writeSync } from 'node:fs'
import { lstat, readFile, realpath } from 'node:fs/promises'
import { extname, join, relative, isAbsolute, sep } from 'node:path'
const check=(value,reason='owned_fixture_refused')=>{if(!value)throw Error(reason)}
check(process.platform==='linux' && process.env.GITHUB_ACTIONS==='true' && process.env.GITHUB_REPOSITORY==='ilovedrrealty/iLoveDRRealty')
const facts=JSON.parse(await readFile('/browser-run/owned.json','utf8'))
check(facts.scope==='owned-property-fact-filters-20261215' && /^[a-f0-9]{32}$/.test(facts.nonce))
const ID='18e0b859-d0d9-4e38-bbe0-448d332735b2'
const fixture = { id: ID, title: 'OWNED Cabarete Villa', description: 'A bright synthetic villa with a garden and private pool.',
  description_es: 'Una villa de prueba luminosa con jardín y piscina privada.', type: 'villa', transaction: 'both', status: 'active',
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
 {title:'Synthetic Financing Preconstruction',seller_financing:true,gated_community:true,tax_exempt:true,construction_status:' Pre Construction '},
 {title:'Synthetic Financing Underconstruction',seller_financing:true,gated_community:true,construction_status:'UNDER--Construction'},
 {title:'Synthetic Gated Pool',gated_community:true,construction_status:'completed',features:['Pool']},
 {title:'Synthetic Tax Benefit',tax_exempt:true,construction_status:'completed',latitude:null,longitude:null},
 {title:'Synthetic Financing Unknown',seller_financing:true,construction_status:'unknown',features:['Pool'],latitude:null,longitude:null},
 {title:'Synthetic Financing Preconstruction Two',seller_financing:true,gated_community:true,tax_exempt:true,construction_status:'\ufeffpre-\u00a0construction\u3000',latitude:null,longitude:null},
 {title:'Synthetic Gated Only',gated_community:true},
 {title:'Synthetic Completed',construction_status:'COMPLETED'},
]
const inventory=Array.from({length:28},(_,index)=>({...fixture,
 id:index===0?ID:'30000000-0000-4000-8000-'+String(index).padStart(12,'0'),
 title:'Synthetic Standard '+index,transaction:'sale',price:100000,currency:'USD',price_per_month:null,price_per_day:null,
 bathrooms:2.5,area_sqft:1000,location:'Cabarete',latitude:19.75,longitude:-70.4,
 seller_financing:false,gated_community:false,tax_exempt:false,construction_status:null,features:['Oceanfront'],
 search_price:100000,search_price_currency:'USD',search_price_period:null,images:[],...(declared[index]??{})}))
let stopping=false,refused=0,malformed=0,reads=0,non_get=0
const requests=[]
const snapshot=()=>({refused,malformed,reads,non_get,requests})
function json(res,status,value){const raw=Buffer.from(JSON.stringify(value));res.writeHead(status,{'Content-Type':'application/json','Content-Length':raw.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(raw)}
function decimal(value){check(/^[0-9]{1,10}(?:\.[0-9]{1,8})?$/.test(value));const[w,f='']=value.split('.');return BigInt(w)*100000000n+BigInt(f.padEnd(8,'0'))}
function matched(params){
 const positives=['seller_financing','gated_community','tax_exempt'],stages=['','pre_construction','under_construction','completed']
 for(const key of [...positives,'construction_status']){check(params.getAll(key).length<=1);check(key==='construction_status'?stages.includes(params.get(key)??''):['','listed'].includes(params.get(key)??''))}
 for(const key of params.keys())check(![...positives,'construction_status'].some(name=>key.startsWith(name+'[')))
 const unit=params.get('area_unit')??'m2',b=params.get('baths'),min=params.get('min_area'),max=params.get('max_area')
 check(['m2','sqft'].includes(unit));for(const k of ['baths','min_area','max_area','area_unit'])check(params.getAll(k).length<=1)
 if(b!==null)check(decimal(b)<=9950000000n && decimal(b)%50000000n===0n)
 if(min!==null)check(decimal(min)<=200000000000000000n);if(max!==null)check(decimal(max)<=200000000000000000n)
 if(min!==null&&max!==null)check(decimal(min)<=decimal(max))
 return inventory.filter(row=>{
  if(positives.some(key=>params.get(key)==='listed'&&row[key]!==true))return false
  const stage=(row.construction_status??'').trim().replace(/[A-Z]/g,char=>char.toLowerCase()).replace(/[\s-]+/g,'_')
  if(params.get('construction_status')&&stage!==params.get('construction_status'))return false
  if(params.getAll('features').some(value=>!row.features.includes(value)))return false
  if(b!==null&&(row.bathrooms===null||BigInt(row.bathrooms*2)*50000000n<decimal(b)))return false
  if(min!==null||max!==null){if(!row.area_sqft||row.area_sqft<=0)return false;const size=BigInt(row.area_sqft)*(unit==='sqft'?100000000n:9290304n);if(min!==null&&size<decimal(min)||max!==null&&size>decimal(max))return false}
  if(params.has('spatial')&&row.latitude===null)return false
  return true
 })
}
const api=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1:8918'),p=u.pathname,m=req.method
 const origin=req.headers.origin;if(origin==='http://127.0.0.1:4176'){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Credentials','true');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS')}
 if(m==='OPTIONS'){res.writeHead(204).end();return}
 if(m!=='GET'){non_get++;json(res,405,{detail:'reads_only'});return}
 if(p==='/__ci/ledger'){check(req.headers['x-owned-fixture']===facts.nonce);json(res,200,snapshot());return}
 reads++;check(reads<=2000)
 if(p==='/health'){json(res,200,{owned:true});return}
 if(p==='/auth/me'){json(res,401,{detail:'Not authenticated'});return}
 if(p==='/site/settings'){json(res,200,{version:0,settings:{translations:{en:{},es:{}}}});return}
 if(p==='/site/editorial'||p.startsWith('/site/editorial/')){json(res,404,{detail:'Not found'});return}
 if(p==='/saved-homes/mine'){json(res,401,{detail:'Not authenticated'});return}
 if(p==='/listings/filter-options'){json(res,200,{locations:[{value:'Cabarete',count:28}],types:[{value:'villa',count:28}]});return}
 if(p==='/listings/'+ID){json(res,200,inventory[0]);return}
 if(p==='/stats/platform'){json(res,200,{active_listings:28,total_value:2800000,realtors:1,registered_users:1});return}
 if(p==='/listings/deal'){json(res,200,[]);return}
 if(p==='/listings'||p==='/listings/map'){
  check(requests.length<200);const params=u.searchParams,all=Object.fromEntries([...new Set(params.keys())].map(k=>[k,params.getAll(k)]))
  const allowed=['page','page_size','purpose','type','types','region','locations','min_price','max_price','beds','baths','min_area','max_area','area_unit','min_roi','features','sort','exclude_ids','include_aggregates','price_currency','usd_to_dop','rental_period','spatial','limit','south','north','west','east','seller_financing','gated_community','tax_exempt','construction_status']
  check([...params.keys()].every(key=>allowed.includes(key)))
  if(params.get('page_size')==='60'){json(res,200,{items:[inventory[0]],total:1,page:1,page_size:60});return}
  if(params.get('page_size')==='3'){matched(params);json(res,200,{items:[],total:0,page:1,page_size:3,median_price:null,avg_roi:null});return}
  const rows=matched(params),total=rows.length
  requests.push({path:p,query:all,total,ids:rows.map(row=>row.id),mapped_total:rows.filter(row=>row.latitude!==null).length,unmapped_total:rows.filter(row=>row.latitude===null).length})
  const withoutSpatial=new URLSearchParams(params);withoutSpatial.delete('spatial')
  const spatial=params.has('spatial')?{spatial_excluded_unlocated:matched(withoutSpatial).length-total}:{}
  if(p==='/listings/map'){
   const items=rows.filter(row=>row.latitude!==null).map(row=>({id:row.id,title:row.title,location:row.location,latitude:row.latitude,longitude:row.longitude,price:100000,currency:'USD',transaction:'sale',price_period:null})),unknown=total-items.length
   json(res,200,{items,total,mapped_total:items.length,unmapped_total:unknown,areas:unknown?[{location:'Cabarete',count:unknown}]:[],ungrouped_total:0,viewport_total:items.length,returned:items.length,limit:5000,truncated:false,bounds:null,...spatial});return
  }
  const page=Number(params.get('page')??1),size=Number(params.get('page_size')??24)
  check(Number.isInteger(page)&&page>=1&&size===24)
  json(res,200,{items:rows.slice((page-1)*size,page*size),total,page,page_size:size,median_price:100000,avg_roi:12.5,...spatial});return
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

const servers=[api,await staticServer('/landing-out',4176)]
await new Promise(resolve=>api.listen(8918,'127.0.0.1',resolve))
const stop=async()=>{if(stopping)return;stopping=true;await Promise.all(servers.map(s=>new Promise(resolve=>{s.close(resolve);s.closeIdleConnections()})));const clean=refused===0&&malformed===0&&non_get===0;writeSync(1,'PROPERTY_FACTS_FIXTURE_RESULT '+JSON.stringify({status:clean?'PASS':'FAIL',refused,malformed,non_get,reads,requests:requests.length,real_backend:false,real_provider:false})+'\n');process.exit(clean?0:1)}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,stop)
process.on('uncaughtException',()=>{writeSync(1,'PROPERTY_FACTS_FIXTURE_FAILURE\n');process.exit(1)})
process.on('unhandledRejection',()=>{writeSync(1,'PROPERTY_FACTS_FIXTURE_FAILURE\n');process.exit(1)})
