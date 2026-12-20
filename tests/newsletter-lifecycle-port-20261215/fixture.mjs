// Owned synthetic browser contract. No backend imports, users, mail, SQL or provider keys.
import {createServer} from 'node:http'
import {createReadStream,writeSync} from 'node:fs'
import {lstat,readFile,realpath} from 'node:fs/promises'
import {extname,join,relative,isAbsolute,sep} from 'node:path'
import {createHash} from 'node:crypto'
const check=(value,reason='owned_fixture_refused')=>{if(!value)throw Error(reason)}
check(process.platform==='linux'&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='ilovedrrealty/iLoveDRRealty')
const facts=JSON.parse(await readFile('/browser-run/owned.json','utf8'))
check(facts.scope==='owned-newsletter-lifecycle-port-20261215'&&/^[a-f0-9]{32}$/.test(facts.nonce)&&/^[a-f0-9]{40}$/.test(facts.frontend))
const ID='18e0b859-d0d9-4e38-bbe0-448d332735b2'
const sites=['http://127.0.0.1:4176','http://127.0.0.1:4177']
const listing={id:ID,title:'OWNED newsletter fixture property',description:'Synthetic only.',description_es:'Solo datos de prueba.',
 type:'villa',transaction:'both',status:'active',price:100000,currency:'USD',price_per_month:1000,price_per_day:90,
 location:'Cabarete, Puerto Plata',location_precision:'area',location_verified:false,latitude:null,longitude:null,
 bedrooms:3,bathrooms:2,area_sqft:2000,lot_size_sqft:4000,roi:12,seller_financing:false,hoa:false,hoa_fee:0,
 association_fee:null,tax_exempt:false,gated_community:false,construction_status:'completed',year_built:2020,features:[],
 images:[],maps_url:null,tag:null,tags:[],video_links:[],tour_3d_url:null,utilities:null,included_utilities:[],deposit_policy:null,
 room_photo_tour:null,submitted_by_name:null,submitted_by_email:null,is_deal:false,deal_discount_value:null,deal_discount_type:'pct',
 created_at:'2026-01-01T00:00:00Z',updated_at:'2026-01-01T00:00:00Z'}
const tokens=new Map(),records=new Map(),digests=[],locales=[]
for(const [index,key] of ['en-390','en-1280','es-390','es-1280'].entries()){
 const id='10000000-0000-4000-8000-'+String(index+1).padStart(12,'0')
 const record={key,consent:'pending',confirm_calls:0,stop_calls:0}
 tokens.set(id+'.'+'a'.repeat(64),{record,action:'confirm'});tokens.set(id+'.'+'b'.repeat(64),{record,action:'unsubscribe'})
}
let reads=0,settingsReads=0,refused=0,malformed=0,unexpectedWrites=0,stopping=false
const calls={subscribe:0,confirm:0,unsubscribe:0}
const digest=value=>createHash('sha256').update(value).digest('hex')
const snapshot=()=>({frontend:facts.frontend,calls:{...calls},records:records.size,subscribe_digests:[...digests],subscribe_locales:[...locales],
 reads,settings_reads:settingsReads,refused,malformed,unexpected_writes:unexpectedWrites})
const overrides=locale=>({
 'newsletter.heading':locale==='en'?'OWNED property updates':'OWNED Novedades de propiedades',
 'newsletter.consent':'STALE_UNLIMITED_DIFFERENT_PURPOSE','newsletter.signup_status.accepted':'STALE_ALREADY_SUBSCRIBED_AND_EMAIL_DELIVERED',
 'newsletter.manage.confirm_note':'STALE_CONFIRM_DIFFERENT_PURPOSE',
 'newsletter.email_label':locale==='en'?'OWNED email address':'OWNED Correo electrónico',
})
function json(res,status,value){const raw=Buffer.from(JSON.stringify(value));res.writeHead(status,{
 'Content-Type':'application/json','Content-Length':raw.length,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}).end(raw)}
async function body(req){let bytes=0;const parts=[];for await(const part of req){bytes+=part.length;check(bytes<=2048);parts.push(part)}return JSON.parse(Buffer.concat(parts).toString('utf8'))}
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).sort().join(',')===keys.toSorted().join(',')
const api=createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://127.0.0.1:8918'),path=url.pathname,method=req.method
 if(sites.includes(req.headers.origin)){
  res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Access-Control-Allow-Credentials','true')
  res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS')
 }
 if(method==='OPTIONS'){res.writeHead(204).end();return}
 if(path==='/__ci/ledger'){check(method==='GET'&&req.headers['x-owned-fixture']===facts.nonce);json(res,200,snapshot());return}
 if(method==='GET'){
  reads++;check(reads<=2500)
  if(path==='/health'){json(res,200,{owned:true});return}
  if(path==='/auth/me'||path==='/saved-homes/mine'){json(res,401,{detail:'Not authenticated'});return}
  if(path==='/site/settings'){settingsReads++;json(res,200,{version:1,settings:{translations:{en:{blog:overrides('en')},es:{blog:overrides('es')}}}});return}
  if(path==='/site/editorial'||path.startsWith('/site/editorial/')){json(res,404,{detail:'Not found'});return}
  if(path==='/listings'){json(res,200,{items:[listing],total:1,page:1,page_size:60});return}
  if(path==='/listings/'+ID){json(res,200,listing);return}
  if(path==='/listings/deal'){json(res,200,[]);return}
  if(path==='/stats/platform'){json(res,200,{active_listings:1,total_value:100000,realtors:1,registered_users:1});return}
 }
 if(method==='POST'&&['/newsletter/subscribe','/newsletter/confirm','/newsletter/unsubscribe'].includes(path)){
  check(req.headers['content-type']==='application/json'&&!req.headers.authorization&&!req.headers.cookie&&!url.search)
  const value=await body(req)
  if(path==='/newsletter/subscribe'){
   check(exact(value,['email','language','consent','consent_version'])&&value.consent===true&&value.consent_version==='property_updates_weekly_v1')
   check(/^(en|es)-(390|1280)@example\.invalid$/.test(value.email)&&value.language===value.email.slice(0,2))
   calls.subscribe++;check(calls.subscribe<=8);locales.push(value.language)
   const hash=digest(JSON.stringify(value));digests.push(hash)
   if(!records.has(value.email)){records.set(value.email,{hash,calls:1});json(res,503,{detail:'Synthetic lost receipt after recording'});return}
   const existing=records.get(value.email);check(existing.hash===hash&&existing.calls===1);existing.calls++
   json(res,202,{status:'accepted'});return
  }
  check(exact(value,['token'])&&typeof value.token==='string'&&tokens.has(value.token))
  const item=tokens.get(value.token),action=path.split('/').at(-1);check(item.action===action)
  if(action==='confirm'){
   calls.confirm++;item.record.confirm_calls++;check(calls.confirm<=20&&item.record.confirm_calls<=5)
   if(item.record.consent==='unsubscribed'){json(res,400,{detail:'Synthetic stopped confirmation'});return}
   item.record.consent='subscribed'
   if(item.record.confirm_calls===1){json(res,503,{detail:'Synthetic lost confirmation receipt'});return}
   json(res,200,{status:'subscribed'});return
  }
  calls.unsubscribe++;item.record.stop_calls++;check(calls.unsubscribe<=8&&item.record.stop_calls<=2)
  item.record.consent='unsubscribed';json(res,200,{status:'unsubscribed'});return
 }
 if(!['GET','HEAD'].includes(method))unexpectedWrites++
 refused++;json(res,404,{detail:'owned_route_refused'})
}catch{malformed++;json(res,400,{detail:'owned_fixture_refused'})}})
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json',
 '.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon','.woff2':'font/woff2','.wasm':'application/wasm'}
async function staticServer(root,port){
 const server=createServer(async(req,res)=>{try{
  check(['GET','HEAD'].includes(req.method))
  const url=new URL(req.url,'http://127.0.0.1:'+port),name=decodeURIComponent(url.pathname)
  check(name.startsWith('/')&&!name.startsWith('//')&&!name.includes('\\')&&!name.includes('\0')&&!name.split('/').some(part=>part==='..'||part==='.'))
  let file=join(root,name.slice(1));if((await lstat(file)).isDirectory())file=join(file,'index.html')
  const resolved=await realpath(file),delta=relative(root,resolved),info=await lstat(resolved)
  check(!isAbsolute(delta)&&delta!=='..'&&!delta.startsWith('..'+sep)&&info.isFile()&&!info.isSymbolicLink())
  res.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream','Cache-Control':'no-store','Content-Length':info.size})
  if(req.method==='HEAD')res.end();else createReadStream(resolved).on('error',()=>res.destroy()).pipe(res)
 }catch{res.writeHead(404).end()}})
 await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));return server
}
const servers=[api,await staticServer('/landing-off',4176),await staticServer('/landing-on',4177)]
await new Promise(resolve=>api.listen(8918,'127.0.0.1',resolve))
async function stop(){if(stopping)return;stopping=true;await Promise.all(servers.map(server=>new Promise(resolve=>{server.close(resolve);server.closeIdleConnections()})))
 const clean=refused===0&&malformed===0&&unexpectedWrites===0
 writeSync(1,'NEWSLETTER_UI_FIXTURE_RESULT '+JSON.stringify({status:clean?'PASS':'FAIL',...snapshot(),real_backend:false,real_provider:false})+'\n');process.exit(clean?0:1)
}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,stop)
process.on('uncaughtException',()=>{writeSync(1,'NEWSLETTER_UI_FIXTURE_FAILURE\n');process.exit(1)})
process.on('unhandledRejection',()=>{writeSync(1,'NEWSLETTER_UI_FIXTURE_FAILURE\n');process.exit(1)})
