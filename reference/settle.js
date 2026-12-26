// Splitting, balances and the fewest payments, with the Krabi trip as a test case.
// Reference for TripSplit. Amounts are whole paise. Run: node settle.js
const M=['You','Asha','Kabir','Meera','Dev','Tara'];
const R=2.7;
const thb=(n)=>({cur:'THB',orig:n,amt:Math.round(n*R*100)});
const inr=(n)=>({cur:'INR',orig:n,amt:n*100});
const eq=(...p)=>({mode:'Equal',w:Object.fromEntries(p.map(x=>[x,1]))});
const ex=[
 {id:'flights',d:19,t:'Flights to Krabi',cat:'plane',...inr(74400),pay:{Asha:49600,You:24800},s:eq(...M)},
 {id:'villa',d:19,t:'Villa, seven nights',cat:'bed',...thb(24000),pay:{Kabir:24000},s:eq(...M)},
 {id:'van',d:19,t:'Airport van',cat:'car',...thb(1800),pay:{You:1800},s:eq(...M)},
 {id:'boat',d:20,t:'Four islands boat',cat:'ticket',...thb(7200),pay:{Meera:7200},s:eq(...M)},
 {id:'market',d:20,t:'Night market dinner',cat:'fork',...thb(2400),pay:{You:2400},s:eq('You','Asha','Kabir','Meera','Dev')},
 {id:'scoot',d:21,t:'Scooters, two days',cat:'car',...thb(2000),pay:{Dev:2000},s:eq('You','Kabir','Meera','Dev')},
 {id:'climb',d:22,t:'Climbing at Railay',cat:'ticket',...thb(4500),pay:{Asha:4500},s:eq('You','Asha','Dev')},
 {id:'groc',d:22,t:'Breakfast groceries',cat:'cart',...thb(1000),pay:{Tara:1000},s:eq(...M)},
 {id:'pier',d:23,t:'Dinner by the pier',cat:'fork',...thb(5000),pay:{Kabir:3000,Asha:2000},s:{mode:'Percent',w:{You:20,Asha:20,Kabir:20,Meera:20,Dev:10,Tara:10}}},
 {id:'kayak',d:24,t:'Kayaks for the morning',cat:'ticket',...thb(1500),pay:{Dev:1500},s:eq(...M)},
 {id:'massage',d:24,t:'Massage for two',cat:'ticket',...thb(1200),pay:{You:1200},s:eq('You','Meera')},
];
const pays=[{from:'Dev',to:'Asha',amt:8000*100,d:21},{from:'Tara',to:'Kabir',amt:5000*100,d:22},{from:'Meera',to:'You',amt:3747*100,d:23}];
// shares always add up to the exact total: round down, then hand out the leftover in join order
function split(e){const k=Object.keys(e.s.w),tot=k.reduce((a,x)=>a+e.s.w[x],0);let out={},sum=0;k.forEach(x=>{out[x]=Math.floor(e.amt*e.s.w[x]/tot);sum+=out[x]});let r=e.amt-sum;for(const x of k){if(r<=0)break;out[x]++;r--}return out}
// several payers, converted; the leftover goes out in join order so it adds up exactly
function paid(e){const k=Object.keys(e.pay),tot=k.reduce((a,x)=>a+e.pay[x],0),o={};let sum=0;for(const x of k){o[x]=Math.floor(e.amt*e.pay[x]/tot);sum+=o[x]}let r=e.amt-sum;for(const x of k){if(r<=0)break;o[x]++;r--}return o}
const net=Object.fromEntries(M.map(m=>[m,0])),spent={...net},share={...net};const pair={};
for(const e of ex){const s=split(e),p=paid(e);e.split=s;e.paid=p;for(const k in s){net[k]-=s[k];share[k]+=s[k]}for(const k in p){net[k]+=p[k];spent[k]+=p[k]}
 for(const a in s)for(const b in p)if(a!==b){const v=s[a]*p[b]/e.amt;pair[a+'>'+b]=(pair[a+'>'+b]||0)+v}}
for(const p of pays){net[p.from]+=p.amt;net[p.to]-=p.amt;pair[p.from+'>'+p.to]=(pair[p.from+'>'+p.to]||0)-p.amt}
const direct=[];for(let i=0;i<M.length;i++)for(let j=i+1;j<M.length;j++){const v=Math.round((pair[M[i]+'>'+M[j]]||0)-(pair[M[j]+'>'+M[i]]||0));if(v>0)direct.push({from:M[i],to:M[j],amt:v});if(v<0)direct.push({from:M[j],to:M[i],amt:-v})}
// exact minimum: split into the most zero-sum subsets, then clear each with size-1 transfers
function simplify(net){const n=Object.entries(net).filter(x=>x[1]!==0),N=n.length,F=1<<N,sum=new Array(F).fill(0),dp=new Array(F).fill(0),pr=new Array(F).fill(-1);
 for(let m=1;m<F;m++){for(let i=0;i<N;i++)if(m>>i&1){sum[m]=sum[m^(1<<i)]+n[i][1];break}
  for(let i=0;i<N;i++)if(m>>i&1){const q=dp[m^(1<<i)];if(q>dp[m]||pr[m]<0){dp[m]=q;pr[m]=i}}if(sum[m]===0)dp[m]++}
 const groups=[];let m=F-1,cur=[];while(m){if(sum[m]===0&&cur.length){groups.push(cur);cur=[]}cur.push(pr[m]);m^=1<<pr[m]}if(cur.length)groups.push(cur);
 const out=[];for(const g of groups){const b=g.map(i=>({n:n[i][0],v:n[i][1]}));for(;;){const d=b.filter(x=>x.v<0).sort((a,c)=>a.v-c.v)[0],c=b.filter(x=>x.v>0).sort((a,c)=>c.v-a.v)[0];if(!d||!c)break;const v=Math.min(-d.v,c.v);d.v+=v;c.v-=v;out.push({from:d.n,to:c.n,amt:v})}}return out}
const plan=simplify(net),total=ex.reduce((a,e)=>a+e.amt,0);
function inrf(p){const neg=p<0;p=Math.abs(p);let r=Math.floor(p/100),c=p%100,s=String(r);if(s.length>3)s=s.slice(0,-3).replace(/\B(?=(\d\d)+$)/g,',')+','+s.slice(-3);return (neg?'−':'')+'₹'+s+(c?'.'+String(c).padStart(2,'0'):'')}
const thbf=n=>'฿'+n.toLocaleString('en-US');
module.exports={M,ex,pays,net,spent,share,direct,plan,total,inrf,thbf,simplify,split};
// more than 14 people: largest debt meets largest credit
function greedy(net){const b=Object.entries(net).map(([n,v])=>({n,v})),out=[];for(;;){const d=b.filter(x=>x.v<0).sort((a,c)=>a.v-c.v)[0],c=b.filter(x=>x.v>0).sort((a,c)=>c.v-a.v)[0];if(!d||!c)return out;const v=Math.min(-d.v,c.v);d.v+=v;c.v-=v;out.push({from:d.n,to:c.n,amt:v})}}
module.exports.greedy=greedy;
if(require.main===module){const ok=(c,m)=>{console.log((c?'ok    ':'FAIL  ')+m);if(!c)process.exitCode=1};
 console.log('Total',inrf(total));for(const m of M)console.log(m.padEnd(6),'paid',inrf(spent[m]),'share',inrf(share[m]),'balance',inrf(net[m]));console.log(plan.map(p=>`${p.from} pays ${p.to} ${inrf(p.amt)}`).join('\n'));
 ok(total===21102000,'total is 2,11,020');ok(Object.values(net).reduce((a,b)=>a+b,0)===0,'balances add up to zero');ok(direct.length===15,'15 direct debts');ok(plan.length===4,'4 simplified payments');
 const one=simplify({A:-50000,B:0,C:50000});ok(one.length===1&&one[0].from==='A'&&one[0].to==='C'&&one[0].amt===50000,'A owes B, B owes C becomes A pays C');
 const th=Object.values(split({amt:10000,s:{w:{a:1,b:1,c:1}}}));ok(th.join()==='3334,3333,3333','100 between three');
 let good=true,better=0;for(let k=0;k<1000;k++){const n=2+Math.floor(Math.random()*8),b={};let s=0;for(let i=0;i<n-1;i++){const v=Math.floor(Math.random()*21-10)*100;b['p'+i]=v;s+=v}b['p'+(n-1)]=-s;const ps=simplify(b),q={...b};for(const p of ps){q[p.from]+=p.amt;q[p.to]-=p.amt}if(Object.values(q).some(v=>v!==0)||ps.length>greedy(b).length)good=false;if(ps.length<greedy(b).length)better++}
 ok(good,'1,000 random groups clear, never worse than greedy (better in '+better+')')}
