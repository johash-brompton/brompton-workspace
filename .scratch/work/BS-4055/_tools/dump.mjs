import fs from 'node:fs'; import vm from 'node:vm';
const L=fs.readFileSync(process.argv[2],'utf8').split('\n');
const code=L.slice(2944,4041).join('\n').replace(/<\/script>[\s\S]*$/,'');
const ctx={window:{}}; vm.createContext(ctx); vm.runInContext(code,ctx,{timeout:2000});
const P=ctx.window.PASSPORT;
const out=P.attributes.map(a=>[a.n,a.section,a.access,a.req,a.applicable,a.title,a.link?'LINK '+a.link:'',a.image?'IMG':'',a.value].join(' | '));
fs.writeFileSync('_tools/attrs.txt',out.join('\n'));
console.log(P.attributes.length, Object.keys(P.attributes[0]));
const c={};for(const a of P.attributes){c[a.section+'/'+a.access]=(c[a.section+'/'+a.access]||0)+1}
console.log(c); const t={};for(const a of P.attributes)t[a.access]=(t[a.access]||0)+1;console.log(t);
console.log(P.attributes.filter(a=>a.link).length,P.attributes.filter(a=>a.image).length,P.attributes.filter(a=>/dynamic data from bms/i.test(a.value||'')).length,P.attributes.filter(a=>!a.value&&!a.link).length);
