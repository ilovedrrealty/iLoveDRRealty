// Synthetic loopback reads only. No real backend, contacts, credentials or providers.
import {createServer} from 'node:http'
import {createReadStream,writeSync} from 'node:fs'
import {lstat,readFile,realpath} from 'node:fs/promises'
import {extname,join,relative,isAbsolute,sep} from 'node:path'
const check=(v,reason='owned_fixture_refused')=>{if(!v)throw Error(reason)}
check(process.platform==='linux'&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='ilovedrrealty/iLoveDRRealty')
const facts=JSON.parse(await readFile('/browser-run/owned.json','utf8'))
check(facts.scope==='owned-contact-actions-repair-20261215'&&/^[a-f0-9]{32}$/.test(facts.nonce))
const ID='18e0b859-d0d9-4e38-bbe0-448d332735b2'
const fixture={id:ID,title:'OWNED Contact fixture property',description:'Synthetic fixture only.',description_es:'Solo datos de prueba.',
 type:'villa',transaction:'both',status:'active',price:100000,currency:'USD',price_per_month:1000,price_per_day:90,
 location:'Cabarete, Puerto Plata',location_precision:'area',location_verified:false,latitude:null,longitude:null,
 bedrooms:3,bathrooms:2,area_sqft:2000,lot_size_sqft:4000,roi:12,seller_financing:false,hoa:false,hoa_fee:0,
 association_fee:null,tax_exempt:false,gated_community:false,construction_status:'completed',year_built:2020,features:[],
 images:[],maps_url:null,tag:null,tags:[],video_links:[],tour_3d_url:null,utilities:null,included_utilities:[],deposit_policy:null,
 room_photo_tour:null,submitted_by_name:null,submitted_by_email:null,is_deal:false,deal_discount_value:null,deal_discount_type:'pct',
 created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'}
let stopping=false,refused=0,malformed=0,reads=0,settingsReads=0,unexpectedWrites=0
const legacy=locale=>({
 'channels.heading':locale==='en'?'OWNED Contact channels':'OWNED Opciones de contacto',
 'channels.items.0.title':'LEGACY_PRIVATE_PHONE_CANARY','channels.items.0.value':'+19995550001',
 'channels.items.1.title':'LEGACY_CONFIRMED_CALENDAR_CANARY','channels.items.1.value':'LEGACY_BOOKED_15_MINUTES_CANARY',
 'channels.items.2.title':'LEGACY_OFFICE_CANARY','channels.items.2.desc':'LEGACY_SANTO_DOMINGO_CANARY',
 'channels.items.2.value':'LEGACY_OFFICE_HOURS_CANARY','map.placeholder':'LEGACY_MAP_CANARY',
 'map.north_val':'LEGACY_EXTRA_OFFICE_CANARY','map.capital_val':'LEGACY_CAPITAL_CANARY',
 'success.heading':'LEGACY_EMAIL_DELIVERED_CANARY','success.sub':'LEGACY_FEW_HOURS_CANARY',
})
const snapshot=()=>({reads,settings_reads:settingsReads,refused,malformed,unexpected_writes:unexpectedWrites})
function json(res,status,value){const raw=Buffer.from(JSON.stringify(value));res.writeHead(status,{'Content-Type':'application/json','Content-Length':raw.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(raw)}
const api=createServer((req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1:8918'),p=u.pathname,m=req.method
 if(req.headers.origin==='http://127.0.0.1:4176'){
  res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Access-Control-Allow-Credentials','true')
  res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS')
 }
 if(m==='OPTIONS'){res.writeHead(204).end();return}
 if(m!=='GET'){unexpectedWrites++;json(res,405,{detail:'No writes in Contact read-only fixture'});return}
 if(p==='/__ci/ledger'){check(req.headers['x-owned-fixture']===facts.nonce);json(res,200,snapshot());return}
 reads++;check(reads<=2000)
 if(p==='/health'){json(res,200,{owned:true});return}
 if(p==='/auth/me'||p==='/saved-homes/mine'){json(res,401,{detail:'Not authenticated'});return}
 if(p==='/site/settings'){settingsReads++;json(res,200,{version:1,settings:{translations:{en:{contact:legacy('en')},es:{contact:legacy('es')}}}});return}
 if(p==='/site/editorial'||p.startsWith('/site/editorial/')){json(res,404,{detail:'Not found'});return}
 if(p==='/listings'){json(res,200,{items:[fixture],total:1,page:1,page_size:60});return}
 if(p==='/listings/'+ID){json(res,200,fixture);return}
 if(p==='/listings/deal'){json(res,200,[]);return}
 if(p==='/stats/platform'){json(res,200,{active_listings:1,total_value:100000,realtors:1,registered_users:1});return}
 refused++;json(res,404,{detail:'owned_route_refused'})
}catch{malformed++;json(res,400,{detail:'owned_fixture_refused'})}})
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json',
 '.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon','.woff2':'font/woff2','.wasm':'application/wasm'}
async function staticServer(root,port){
 const server=createServer(async(req,res)=>{try{
  check(['GET','HEAD'].includes(req.method))
  const url=new URL(req.url,'http://127.0.0.1:'+port),name=decodeURIComponent(url.pathname)
  check(name.startsWith('/')&&!name.startsWith('//')&&!name.includes('\\')&&!name.includes('\0')&&!name.split('/').some(p=>p==='..'||p==='.'))
  let file=join(root,name.slice(1));if((await lstat(file)).isDirectory())file=join(file,'index.html')
  const resolved=await realpath(file),delta=relative(root,resolved)
  check(!isAbsolute(delta)&&delta!=='..'&&!delta.startsWith('..'+sep))
  const info=await lstat(resolved);check(info.isFile()&&!info.isSymbolicLink())
  res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream','Cache-Control':'no-store','Content-Length':info.size})
  if(req.method==='HEAD')res.end();else createReadStream(resolved).on('error',()=>res.destroy()).pipe(res)
 }catch{res.writeHead(404).end()}})
 await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));return server
}
const servers=[api,await staticServer('/landing-off',4176)]
await new Promise(resolve=>api.listen(8918,'127.0.0.1',resolve))
async function stop(){if(stopping)return;stopping=true;await Promise.all(servers.map(s=>new Promise(resolve=>{s.close(resolve);s.closeIdleConnections()})))
 const clean=refused===0&&malformed===0&&unexpectedWrites===0
 writeSync(1,'CONTACT_ACTIONS_UI_FIXTURE_RESULT '+JSON.stringify({status:clean?'PASS':'FAIL',...snapshot(),real_backend:false,real_provider:false})+'\n');process.exit(clean?0:1)
}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,stop)
process.on('uncaughtException',()=>{writeSync(1,'CONTACT_ACTIONS_UI_FIXTURE_FAILURE\n');process.exit(1)})
process.on('unhandledRejection',()=>{writeSync(1,'CONTACT_ACTIONS_UI_FIXTURE_FAILURE\n');process.exit(1)})
