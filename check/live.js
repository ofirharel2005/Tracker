// what is really published now, and whether the nightly data is still being made.  node check/live.js
const sh=(...a)=>require("child_process").execFileSync("curl",["-sSfL","--retry","3","--max-time","120",...a],{maxBuffer:2e8}),R="https://raw.githubusercontent.com/ofirharel2005/Tracker/main/";
let bad=0;const say=(ok,t)=>{if(!ok)bad++;console.log(ok?"ok ":"BAD",t)},tryIt=(n,f)=>{try{f()}catch(e){say(false,n+" "+String(e.message).slice(0,140))}},days=t=>(Date.now()-t)/864e5;
tryIt("version",()=>{const v=sh(R+"version.txt").toString().trim(),h=sh(R+"index.html").toString();console.log("released version",v);say(h.includes(`name="app-version" content="${v}"`),"the page and version.txt agree");for(const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(m[1]);say(true,"the code is whole")});
tryIt("old.html",()=>{const v=+sh(R+"version.txt"),o=+(sh(R+"old.html").toString().match(/name="app-version" content="(\d+)"/)||[])[1];say(o>0&&o<v,"the version to go back to, "+o)});
tryIt("season.json",()=>{const j=JSON.parse(sh(R+"season.json")),t=Math.max(...Object.values(j).map(x=>+x?.t||0));say(days(t)<4,"season.json is "+days(t).toFixed(1)+" days old")});
tryIt("data/imdb.json",()=>say(JSON.parse(sh(R+"data/imdb.json")).length>1000,"imdb.json"));
tryIt("episode ratings",()=>{const u="https://github.com/ofirharel2005/Tracker/releases/download/ratings/ep-ratings.json",h=sh("-D","-","-o","/dev/null",u).toString(),d=[...h.matchAll(/last-modified: (.*)/gi)].pop();const j=JSON.parse(sh(u));say(Object.keys(j).length>1000,"episode ratings, "+Object.keys(j).length+" series");if(d)say(days(Date.parse(d[1]))<4,"episode ratings are "+days(Date.parse(d[1])).toFixed(1)+" days old")});
console.log("BAD",bad);process.exit(bad?1:0);
