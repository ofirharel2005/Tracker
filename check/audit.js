// Watchlist: every screen, healthy and with every outside service failing.  node audit.js <dir of the app> [modes] [outdir]
let pw;for(const p of["playwright","/opt/npm-tools/node_modules/playwright"])try{pw??=require(p)}catch{}
const{chromium}=pw,http=require("http"),fs=require("fs"),path=require("path");
const nap=t=>new Promise(r=>setTimeout(r,t));
const[,,root=path.resolve("."),modes="ok,down,hang,junk,cut",out="/tmp/wlaudit"]=process.argv.map((x,n)=>n==2?path.resolve(x):x);fs.mkdirSync(out,{recursive:true});
const DB=JSON.parse(fs.readFileSync(root+"/data/imdb.json")).slice(0,60),tt=n=>"tt"+String(n).padStart(7,"0"),by=Object.fromEntries(DB.map(x=>[x[0],x]));
const items={};DB.forEach((x,k)=>{const id=tt(x[0]),s=x[3]=="s",st=["want","watching","watched"][k%3];items[id]={id,title:x[5],type:s?"series":"movie",year:String(x[2]),status:st,imdb:String(x[1]/10),genre:x[4].replace(/,/g,", "),rating:k%5?0:8,added:Date.now()-k*864e5,updated:Date.now()-k*864e5,ep:{},seasons:{}}});
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==","base64");
function answer(u){const h=u.hostname,p=u.pathname,q=u.searchParams;let m;
 if(/image\.tmdb|media-amazon|tvmaze\.com$/.test(h)&&/\.(jpg|png)$/.test(p))return[png,"image/png"];
 if(h=="www.omdbapi.com"){const e=by[+(q.get("i")||"").slice(2)];
  if(q.get("Season"))return{Response:"True",Season:q.get("Season"),totalSeasons:"2",Episodes:[1,2,3].map(n=>({Title:"Episode "+n,Released:"2010-01-0"+n,Episode:String(n),imdbRating:"8.1",imdbID:tt(9e6+n)}))};
  if(q.get("s"))return{Response:"True",totalResults:"3",Search:DB.slice(0,3).map(x=>({Title:x[5],Year:String(x[2]),imdbID:tt(x[0]),Type:x[3]=="s"?"series":"movie",Poster:"N/A"}))};
  return e?{Response:"True",Title:e[5],Year:String(e[2]),Type:e[3]=="s"?"series":"movie",Genre:e[4],Plot:"A story.",Actors:"John Doe, Jane Roe",Director:"Some One",Poster:"N/A",imdbRating:String(e[1]/10),imdbVotes:"1,000",imdbID:tt(e[0]),totalSeasons:"2",Runtime:"45 min",Released:"01 Jan 2010"}:{Response:"False",Error:"Not found"}}
 if(h=="api.themoviedb.org"){const id=+(p.match(/\/(\d+)/)||[])[1]||1;
  if(m=p.match(/find\/tt(\d+)/)){const e=by[+m[1]];const r=[{id:+m[1],name:e?.[5]||"x",title:e?.[5]||"x",poster_path:"/a.jpg",overview:"סיפור"}];return e?.[3]=="m"?{movie_results:r,tv_results:[]}:{movie_results:[],tv_results:r}}
  if(/external_ids/.test(p))return{id,imdb_id:tt(id)};if(/credits/.test(p))return{cast:[{id:5,name:"John Doe",character:"Hero",profile_path:"/p.jpg"}],crew:[]};
  if(/\/person\//.test(p))return{id:5,name:"John Doe",biography:"",profile_path:"/p.jpg",cast:[],crew:[]};
  if(/search|discover|trending|recommend|similar|on_the_air|popular/.test(p))return{page:1,total_pages:1,total_results:6,results:DB.slice(0,6).map(x=>({id:x[0],media_type:x[3]=="s"?"tv":"movie",name:x[5],title:x[5],original_name:x[5],poster_path:"/a.jpg",first_air_date:x[2]+"-01-01",release_date:x[2]+"-01-01",vote_average:8,vote_count:500,genre_ids:[18],overview:"סיפור"}))};
  if(+(p.match(/season\/(\d+)/)||[])[1]>2)return{success:false,status_code:34};if(/season\//.test(p))return{episodes:[1,2,3].map(n=>({episode_number:n,name:"פרק "+n,air_date:"2010-01-0"+n,vote_average:8}))};
  return{id,name:by[id]?.[5]||"x",title:by[id]?.[5]||"x",overview:"סיפור",status:"Ended",seasons:[{season_number:1,episode_count:3},{season_number:2,episode_count:3}],genres:[],results:[],cast:[],images:{}}}
 if(/firebasedatabase/.test(h))return null;
 return h=="graphql.anilist.co"?{data:{Page:{media:[],airingSchedules:[],pageInfo:{}}}}:h=="api.tvmaze.com"?[]:{};}
(async()=>{let bad=0;const T={".html":"text/html",".js":"text/javascript",".json":"application/json",".png":"image/png",".txt":"text/plain",".webmanifest":"application/json"};
 const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split("?")[0].replace(/^\/Tracker/,"")).replace(/\/$/,"/index.html"));if(!f.startsWith(path.resolve(root))||!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{"content-type":T[path.extname(f)]||"text/plain"});r.end(fs.readFileSync(f))}).listen(0);
 const base="http://localhost:"+srv.address().port+"/Tracker/",ser=DB.find(x=>x[3]=="s"),mov=DB.find(x=>x[3]=="m");
 const screens={home:"/",library:"/library",search:"/search",lists:"/lists",chat:"/chat",settings:"/settings",seasonal:"/seasonal",week:"/week",tonight:"/tonight",stats:"/stats",genre:"/genre/Drama/all",list:"/list/all/0",series:"/i/"+tt(ser[0]),movie:"/i/"+tt(mov[0]),ratings:"/i/"+tt(ser[0])+"/ratings",person:"/p/5"};
 const b=await chromium.launch();
 for(const mode of modes.split(","))await Promise.all([["phone",{width:412,height:915}],["pc",{width:1280,height:800}]].map(async([kind,viewport])=>{
  const c=await b.newContext({viewport,serviceWorkers:"block",isMobile:kind=="phone",hasTouch:kind=="phone"}),p=await c.newPage(),errs=[];p.on("pageerror",e=>errs.push(e.message.slice(0,160)));let sick=false;
  await c.route(u=>u.hostname!="localhost",r=>{const u=new URL(r.request().url()),h={"access-control-allow-origin":"*","access-control-allow-headers":"*"};if(/fonts\./.test(u.hostname))return r.abort();
   if(sick){if(mode=="hang")return;if(mode=="cut")return r.abort();if(mode=="junk")return r.fulfill({status:200,headers:h,contentType:"text/html",body:"<html>sorry</html>"});return r.fulfill({status:503,headers:h,body:"down"})}
   if(r.request().method()=="OPTIONS")return r.fulfill({status:204,headers:h});const a=answer(u);return Array.isArray(a)&&Buffer.isBuffer(a[0])?r.fulfill({headers:h,contentType:a[1],body:a[0]}):r.fulfill({headers:h,contentType:"application/json",body:JSON.stringify(a)})});
  await p.goto(base+"version.txt");await p.evaluate(v=>{localStorage.setItem("watchlist-db",JSON.stringify(v))},{v:1,settings:{apiKey:"abc",tmdbKey:"0123456789abcdef0123456789abcdef",lastBackup:Date.now()},items,removed:{},lists:{l1:{id:"l1",name:"רשימה",ids:[tt(ser[0])],items:[tt(ser[0])]}},listsDel:{}});sick=mode!="ok";
  await p.goto(base,{waitUntil:"domcontentloaded"});await nap(2500);
  for(const[name,h]of Object.entries(screens)){errs.length=0;const t=Date.now();let e="";try{await p.evaluate(h=>{location.hash="#"+h},h)}catch(x){e="page stuck"}await nap(mode=="hang"?15000:name=="ratings"?6000:2500);
   let r=[];try{r=await Promise.race([p.evaluate(()=>{const v=[],t=document.body.innerText;const m=document.querySelector("#app,main,#view")||document.body;if(m.innerText.trim().length<8)v.push("empty");for(const x of["undefined","NaN","[object"])if(new RegExp("(^|\\s)"+x.replace("[","\\[")).test(t))v.push("says "+x);const w=document.documentElement.scrollWidth-innerWidth;if(w>2)v.push("sideways "+w);if(/טוען|מחפש…/.test(m.innerText))v.push("loading: "+m.innerText.match(/.{0,20}(טוען|מחפש…).{0,20}/)[0]);return v}),nap(8000).then(()=>["page frozen"])])}catch(x){r=[x.message.slice(0,80)]}
   if(name=="series"||mode=="ok")await p.screenshot({path:`${out}/${mode}_${kind}_${name}.png`}).catch(()=>{});
   const all=[e,...r,...new Set(errs)].filter(Boolean);if(all.length){bad++;console.log(mode,kind,name,all.join(" | "))}}
  await c.close()}));
 console.log("BAD",bad);process.exit(0)})();
