// Actual new SEO helpers and metadata; all API inputs are synthetic.
const {test}=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript')
const root=path.resolve(__dirname,'..'),cache=new Map()
function load(relative,globals={}){
 const file=path.join(root,relative),module={exports:{}}
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText
 vm.runInNewContext(code,{module,exports:module.exports,URL,AbortSignal,Date,process:{env:{NEXT_PUBLIC_API_URL:'https://owned.example.invalid'}},...globals,require(name){
  if(!name.startsWith('.'))throw Error('Unapproved SEO import '+name)
  const dependency=path.relative(root,path.resolve(path.dirname(file),name+'.ts'))
  if(!cache.has(dependency))cache.set(dependency,load(dependency,globals))
  return cache.get(dependency)
 }},{filename:relative,timeout:3000})
 return module.exports
}
const plain=value=>JSON.parse(JSON.stringify(value))
const seo=load('apps/landing/src/lib/seo.ts'),listing=load('apps/landing/src/lib/listingSeo.ts')
const base={title:'Synthetic Cabarete Villa GC 1234',type:'villa',transaction:'both',location:'Cabarete',location_precision:'area',price:120000,currency:'USD',price_per_month:1200,price_per_day:100,bedrooms:3,area_sqft:2000,construction_status:'completed'}
test('canonical metadata and reciprocal location language pairs retain production trailing-slash URLs',()=>{
 assert.equal(seo.canonicalPath('/search'),'/search/')
 assert.equal(seo.canonicalPath('/search?purpose=rent'),'/search/?purpose=rent')
 for(const slug of ['cabarete','sosua','samana-las-terrenas','santiago','puerto-plata','punta-cana']){
  const pair={en:`/real-estate/${slug}/`,es:`/es/bienes-raices/${slug}/`}
  assert.deepEqual(plain(seo.languagePair(pair.en)),pair);assert.deepEqual(plain(seo.languagePair(pair.es)),pair)
  const metadata=seo.publicMetadata({title:'Synthetic title',description:'Synthetic description',path:pair.en,languages:pair})
  assert.deepEqual(plain(metadata.alternates),{canonical:pair.en,languages:pair})
 }
 assert.equal(seo.languagePair('/private-not-a-route'),null)
})
test('crawler rules expose public inventory and exclude account/admin paths rather than blanket disallow',()=>{
 const robots=load('apps/landing/src/app/robots.ts').default()
 assert.equal(robots.rules.allow,'/');assert.equal(robots.sitemap,'https://ilovedrrealty.com/sitemap.xml')
 for(const value of ['/admin/','/account/','/login','/signup','/api/'])assert.ok(robots.rules.disallow.includes(value))
 assert.ok(!robots.rules.disallow.includes('/'))
})
test('hidden or unknown precision never leaks free-form property identity to SEO helpers',()=>{
 for(const precision of ['hidden',null,undefined,'unexpected']){
  const row={...base,title:'PRIVATE_TITLE_CANARY',location:'PRIVATE_STREET_CANARY',description:'PRIVATE_DESCRIPTION_CANARY',location_precision:precision}
  const value=listing.listingPublicIdentity(row)
  assert.equal(value.area,null);assert.equal(value.description,null)
  for(const result of [value,listing.listingMetaTitle(row),listing.listingMetaDescription(row)])assert.ok(!JSON.stringify(result).includes('PRIVATE_'))
 }
 const allowed=listing.listingPublicIdentity(base)
 assert.equal(allowed.area,'Cabarete');assert.ok(!allowed.title.includes('GC 1234'))
 const unrecognized=listing.listingPublicIdentity({...base,location:'PRIVATE_STREET_CANARY'})
 assert.equal(unrecognized.area,null);assert.ok(!JSON.stringify(unrecognized).includes('PRIVATE_'))
})
test('native sale, monthly and daily rates stay separate and never infer an unsupported currency or rental period',()=>{
 assert.deepEqual(plain(listing.listingPublicRates(base)),[{basis:'sale',amount:120000,currency:'USD'},{basis:'month',amount:1200,currency:'USD'},{basis:'day',amount:100,currency:'USD'}])
 for(const currency of ['',null,'EUR','INVALID'])assert.deepEqual(plain(listing.listingPublicRates({...base,currency})),[])
 const rent={...base,transaction:'rent',price:120000,price_per_month:null,price_per_day:100,currency:'DOP'}
 assert.deepEqual(plain(listing.listingPublicRates(rent)),[{basis:'day',amount:100,currency:'DOP'}])
 assert.match(listing.listingPriceLabel(rent),/RD\$.*\/day$/)
 const ambiguous={...rent,price_per_day:null}
 assert.deepEqual(plain(listing.listingPublicRates(ambiguous)),[])
 assert.equal(listing.listingPriceLabel(ambiguous),null)
})
test('variable development price and malformed amounts are not published as a firm sale quote',()=>{
 for(const stage of ['pre_construction','under_construction'])assert.ok(listing.listingPublicRates({...base,construction_status:stage}).every(row=>row.basis!=='sale'))
 for(const amount of [null,undefined,0,-1,Infinity,'not-money',{},[],true])assert.ok(listing.listingPublicRates({...base,price:amount}).every(row=>row.basis!=='sale'))
 assert.ok(!listing.listingMetaDescription(base).includes('Verified listing'))
})
test('location-card API projection omits hidden identity and limits published cards to the requested public facts',async()=>{
 const calls=[],rows=[{...base,status:'active',id:'40000000-0000-4000-8000-000000000001',images:[]},{...base,status:'active',id:'40000000-0000-4000-8000-000000000002',location_precision:'hidden',title:'PRIVATE_TITLE_CANARY',location:'PRIVATE_STREET_CANARY',description:'PRIVATE_DESCRIPTION_CANARY',images:[]}]
 const location=load('apps/landing/src/lib/locationListings.ts',{fetch:async(url,options)=>{calls.push({url:String(url),options});return{ok:true,json:async()=>({items:rows,total:2})}}})
 const result=await location.fetchLocationListings(['Cabarete'])
 assert.equal(calls.length,1);assert.ok(calls[0].url.startsWith('https://owned.example.invalid/listings?'))
 assert.equal(calls[0].options.credentials,'omit');assert.equal(calls[0].options.cache,'no-store')
 assert.equal(result.items.length,2);assert.equal(result.items[0].location,'Cabarete');assert.equal(result.items[0].title,'Synthetic Cabarete Villa');assert.equal(result.items[0].priceLabel,'US$120,000')
 assert.equal(result.items[1].location,null);assert.notEqual(result.items[1].title,'PRIVATE_TITLE_CANARY')
 assert.ok(!JSON.stringify(result).includes('PRIVATE_'))
})
test('actual server listing reader accepts active same-ID only and distinguishes404 from failed or invalid receipts',async()=>{
 const filename='apps/landing/src/app/listing/[id]/page.tsx',source=fs.readFileSync(path.join(root,filename),'utf8'),ast=ts.createSourceFile(filename,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
 const fn=ast.statements.filter(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='getListing')
 assert.equal(fn.length,1)
 const code=ts.transpileModule(fn[0].getText(ast)+'\nmodule.exports={getListing}',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText
 const id='40000000-0000-4000-8000-000000000001',calls=[],module={exports:{}};let response
 vm.runInNewContext(code,{module,exports:module.exports,API_URL:'https://owned.example.invalid/',LISTING_ID:/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/,AbortSignal,fetch:async(url,options)=>{calls.push({url,options});if(response instanceof Error)throw response;return response}},{filename,timeout:3000})
 const reader=module.exports.getListing
 for(const invalid of ['',id.toUpperCase().replace('40000000','A0000000'),'../private','not-an-id'])assert.equal(await reader(invalid),null)
 assert.equal(calls.length,0)
 response={ok:true,status:200,json:async()=>({id,status:'active',title:'Synthetic'})};assert.equal((await reader(id)).id,id)
 assert.equal(calls[0].url,'https://owned.example.invalid/listings/'+id);assert.equal(calls[0].options.credentials,'omit');assert.equal(calls[0].options.cache,'no-store');assert.ok(calls[0].options.signal instanceof AbortSignal)
 response={ok:false,status:404};assert.equal(await reader(id),null)
 for(const value of [null,[],{id,status:'inactive'},{id:'40000000-0000-4000-8000-000000000002',status:'active'}]){response={ok:true,status:200,json:async()=>value};await assert.rejects(reader(id),/Current property details could not be loaded/)}
 for(const status of [400,401,403,429,500,503]){response={ok:false,status};await assert.rejects(reader(id),/Current property details could not be loaded/)}
 response=new Error('PRIVATE_TRANSPORT_CANARY');await assert.rejects(reader(id),error=>error.message==='Current property details could not be loaded')
 response={ok:true,status:200,json:async()=>{throw Error('PRIVATE_JSON_CANARY')}};await assert.rejects(reader(id),error=>error.message==='Current property details could not be loaded')
})
test('actual seller-query effect and tab handler align the form interest while preserving the contact draft',()=>{
 const filename='apps/landing/src/views/Contact.tsx',source=fs.readFileSync(path.join(root,filename),'utf8'),ast=ts.createSourceFile(filename,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
 const component=ast.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='Contact')
 const handler=component.body.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='switchTab')
 const effect=component.body.statements.find(node=>ts.isExpressionStatement(node)&&ts.isCallExpression(node.expression)&&node.expression.expression.getText(ast)==='useEffect')
 const constants=ast.statements.filter(node=>ts.isVariableStatement(node)&&node.declarationList.declarations.some(d=>['BUYER_INTEREST_VALUES','SELLER_INTEREST_VALUES'].includes(d.name.getText(ast))))
 assert.equal(constants.length,2);assert.ok(handler&&effect)
 const code=ts.transpileModule(constants.map(node=>node.getText(ast)).join('\n')+'\n'+handler.getText(ast)+'\nmodule.exports={switchTab,runEffect:'+effect.expression.arguments[0].getText(ast)+'}',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText
 const module={exports:{}},window={location:{search:'?type=sell'}},draft={name:'Synthetic visitor',email:'synthetic@example.invalid',phone:'',message:'Synthetic retained note',interest:'Buying a property'};let tab='buyer',form=draft
 vm.runInNewContext(code,{module,exports:module.exports,window,URLSearchParams,setTab:next=>{tab=next},setForm:update=>{form=update(form)}},{filename,timeout:3000})
 module.exports.runEffect();assert.equal(tab,'seller');assert.equal(form.interest,'Selling my property')
 for(const key of ['name','email','phone','message'])assert.equal(form[key],draft[key])
 module.exports.switchTab('buyer');assert.equal(tab,'buyer');assert.equal(form.interest,'Buying a property')
 window.location.search='?type=buy';module.exports.runEffect();assert.equal(tab,'buyer');assert.equal(form.interest,'Buying a property')
})
test('fresh public routes explicitly request dynamic rendering instead of masking Next15 static bailout as transport failure',()=>{
 const routes=['listing/[id]','real-estate/[slug]','es/bienes-raices/[slug]']
 const values=routes.map(route=>{
  const filename=`apps/landing/src/app/${route}/page.tsx`,source=fs.readFileSync(path.join(root,filename),'utf8'),ast=ts.createSourceFile(filename,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
  const declarations=ast.statements.filter(node=>ts.isVariableStatement(node)&&node.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)).flatMap(node=>[...node.declarationList.declarations])
  const dynamic=declarations.find(node=>node.name.getText(ast)==='dynamic')
  assert.ok(dynamic&&ts.isStringLiteral(dynamic.initializer));assert.equal(dynamic.initializer.text,'force-dynamic',route)
  assert.ok(ast.statements.some(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='generateStaticParams'),route)
  return dynamic.initializer.text
 })
 const dependency=require.resolve('next/dist/server/app-render/dynamic-rendering'),text=fs.readFileSync(dependency,'utf8'),ast=ts.createSourceFile(dependency,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS)
 assert.equal(require('next/package.json').version,'15.5.18')
 const fn=ast.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='markCurrentScopeAsDynamic');assert.ok(fn)
 const context={_hooksservercontext:require('next/dist/client/components/hooks-server-context'),module:{exports:{}}}
 vm.runInNewContext(fn.getText(ast)+'\nmodule.exports={markCurrentScopeAsDynamic}',context,{filename:dependency,timeout:3000})
 const mark=context.module.exports.markCurrentScopeAsDynamic
 assert.throws(()=>mark({route:'/owned-listing'},{type:'prerender-legacy',revalidate:100},'no-store fetch'),error=>error.digest==='DYNAMIC_SERVER_USAGE')
 for(const mode of values)assert.doesNotThrow(()=>mark({route:'/owned-listing',forceDynamic:mode==='force-dynamic'},{type:'prerender-legacy',revalidate:100},'no-store fetch'))
})
