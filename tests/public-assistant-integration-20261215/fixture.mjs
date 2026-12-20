// Owned synthetic API contract only. No backend imports, keys, DB or providers.
import {createServer} from 'node:http'
import {createReadStream,writeSync} from 'node:fs'
import {lstat,readFile,realpath} from 'node:fs/promises'
import {extname,join,relative,isAbsolute,sep} from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
const check=(v,reason='owned_fixture_refused')=>{if(!v)throw Error(reason)}
check(process.platform==='linux'&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='ilovedrrealty/iLoveDRRealty')
const facts=JSON.parse(await readFile('/browser-run/owned.json','utf8'));check(facts.scope==='owned-public-assistant-integration-20261215'&&/^[a-f0-9]{32}$/.test(facts.nonce))
const ID='18e0b859-d0d9-4e38-bbe0-448d332735b2',CSRF='a'.repeat(64)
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

let modelEnabled=false,stopping=false,refused=0,malformed=0,reads=0,controls=0,unexpectedWrites=0
const calls={session:0,turn:0,review:0,confirm:0},prepared=new Map(),records=new Map(),confirmDigests=[],turnLocales=[],reviewLocales=[]
const digest=value=>createHash('sha256').update(value).digest('hex')
const snapshot=()=>({calls:{...calls},records:records.size,prepared:prepared.size,confirm_digests:confirmDigests,turn_locales:turnLocales,review_locales:reviewLocales,refused,malformed,reads,controls,unexpected_writes:unexpectedWrites})
function json(res,status,value){const raw=Buffer.from(JSON.stringify(value));res.writeHead(status,{'Content-Type':'application/json','Content-Length':raw.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(raw)}
async function body(req,maximum=8192){let size=0;const parts=[];for await(const part of req){size+=part.length;check(size<=maximum);parts.push(part)}return JSON.parse(Buffer.concat(parts).toString('utf8'))}
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===keys.toSorted().join(',')
const api=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1:8918'),p=u.pathname,m=req.method,o=req.headers.origin
 if(['http://127.0.0.1:4176','http://127.0.0.1:4177'].includes(o)){res.setHeader('Access-Control-Allow-Origin',o);res.setHeader('Access-Control-Allow-Credentials','true');res.setHeader('Access-Control-Allow-Headers','Content-Type,X-Assistant-CSRF');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS')}
 if(m==='OPTIONS'){res.writeHead(204).end();return}
 if(p.startsWith('/__ci/')){check(req.headers['x-owned-fixture']===facts.nonce);if(m==='GET'&&p==='/__ci/ledger'){json(res,200,snapshot());return}check(m==='POST'&&p==='/__ci/control');const v=await body(req,128);check(exact(v,['model_enabled'])&&typeof v.model_enabled==='boolean');modelEnabled=v.model_enabled;controls++;check(controls<=8);json(res,200,snapshot());return}
 if(m==='GET'){
  reads++;check(reads<=2000)
  if(p==='/health'){json(res,200,{owned:true});return}
  if(p==='/auth/me'||p==='/saved-homes/mine'){json(res,401,{detail:'Not authenticated'});return}
  if(p==='/site/settings'){json(res,200,{version:0,settings:{translations:{en:{},es:{}}}});return}
  if(p==='/site/editorial'||p.startsWith('/site/editorial/')){json(res,404,{detail:'Not found'});return}
  if(p==='/listings'){json(res,200,{items:[fixture],total:1,page:Number(u.searchParams.get('page')??1),page_size:Number(u.searchParams.get('page_size')??60)});return}
  if(p==='/listings/'+ID){json(res,200,fixture);return}
  if(p==='/listings/deal'){json(res,200,[]);return}
  if(p==='/stats/platform'){json(res,200,{active_listings:1,total_value:100000,realtors:1,registered_users:1});return}
 }
 if(m==='POST'&&p.startsWith('/public/assistant/')){
  check(!req.headers.authorization);const v=await body(req)
  if(p==='/public/assistant/session'){check(exact(v,[])&&!req.headers['x-assistant-csrf']);calls.session++;check(calls.session<=12);json(res,200,{csrf_token:CSRF,session_expires_at:Math.floor(Date.now()/1000)+3600,model_enabled:modelEnabled,contact_enabled:true});return}
  check(req.headers['x-assistant-csrf']===CSRF)
  if(p==='/public/assistant/turn'){
   check(modelEnabled&&exact(v,['locale','message'])&&['en','es'].includes(v.locale)&&v.message==='Public property facts');calls.turn++;check(calls.turn<=4);turnLocales.push(v.locale)
   json(res,200,{locale:v.locale,answer:'<b>Owned public answer</b> https://invalid.example/no-link',citations:[{listing_id:ID,url:'https://ilovedrrealty.com/listing/'+ID+'/',label:'Synthetic public listing'}],model_invoked:true,grounding_scope:'cited_listing_facts_only',availability_verified:false});return
  }
  if(p==='/public/assistant/contact-review'){
   check(exact(v,['locale','draft'])&&['en','es'].includes(v.locale));const d=v.draft;check(exact(d,['intent','name','email','phone','message','property_id','contact_consent'])&&['buy','property_inquiry'].includes(d.intent)&&d.name==='Synthetic Person'&&d.email==='synthetic@example.com'&&d.phone===null&&d.message==='Private synthetic note'&&d.contact_consent===true)
   check(d.intent==='property_inquiry'?d.property_id===ID:d.property_id===null)
   calls.review++;check(calls.review<=8);reviewLocales.push(v.locale)
   const issued=Math.floor(Date.now()/1000),token='v1.'+issued+'.'+randomUUID()+'.'+'b'.repeat(64)+'.'+'c'.repeat(64),review={...d,locale:v.locale,consent_version:'contact_request_v1',consent_text:v.locale==='en'?'Synthetic exact signed consent.':'Consentimiento sintético exacto.'},out={review,confirmation_token:token,expires_at:issued+600}
   prepared.set(token,out);json(res,200,out);return
  }
  if(p==='/public/assistant/contact-confirm'){
   check(exact(v,['review','confirmation_token','customer_confirmed'])&&v.customer_confirmed===true&&prepared.has(v.confirmation_token));const original=prepared.get(v.confirmation_token);check(JSON.stringify(v.review)===JSON.stringify(original.review));calls.confirm++;check(calls.confirm<=12)
   const hash=digest(JSON.stringify(v)),known=records.get(v.confirmation_token);confirmDigests.push(hash)
   if(!known){records.set(v.confirmation_token,{hash,reference:randomUUID()});json(res,503,{error:'submission_unknown'});return}
   check(known.hash===hash);json(res,200,{reference:known.reference,recorded:true,replayed:true,delivery_confirmed:false});return
  }
 }
 if(!['GET','HEAD'].includes(m))unexpectedWrites++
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


const servers=[api,await staticServer('/landing-off',4176),await staticServer('/landing-on',4177)]
await new Promise(resolve=>api.listen(8918,'127.0.0.1',resolve))
const stop=async()=>{if(stopping)return;stopping=true;await Promise.all(servers.map(s=>new Promise(resolve=>{s.close(resolve);s.closeIdleConnections()})));const clean=refused===0&&malformed===0&&unexpectedWrites===0;writeSync(1,'ASSISTANT_UI_FIXTURE_RESULT '+JSON.stringify({status:clean?'PASS':'FAIL',refused,malformed,unexpected_writes:unexpectedWrites,calls,records:records.size,controls,real_backend:false,real_provider:false})+'\n');process.exit(clean?0:1)}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,stop)
process.on('uncaughtException',()=>{writeSync(1,'ASSISTANT_UI_FIXTURE_FAILURE\n');process.exit(1)})
process.on('unhandledRejection',()=>{writeSync(1,'ASSISTANT_UI_FIXTURE_FAILURE\n');process.exit(1)})
