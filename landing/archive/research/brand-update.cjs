const fs=require('fs'), brand=require('./brand.json');
const read=p=>fs.readFileSync(p,'utf8'),write=(p,v)=>fs.writeFileSync(p,v);
const old=read('work/index.html');
if(old.includes('%%hero%%')||!old.includes('%%css%%'))throw Error('Expected original template');
write('work/template.html',old
.replace(/<title>.*?<\/title>/,'<title>%%brand%% — %%tagline%%</title>\n<meta property="og:title" content="%%brand%% — %%tagline%%">\n<meta property="og:description" content="%%meaning%%">')
.replace(/<h1>.*?<\/h1>/,'<h1>%%hero%%</h1>')
.replace('Connect families with specialists, coordinate therapy and manage every visit across your development centers.','%%brand%% connects families with specialists and helps child development centers coordinate therapy, visits and follow-ups.')
.replace('One family. One first connection.<br>A new way to reach care.','%%meaning%%')
.replace('THE PRODUCT FILM','%%brand%% · PRODUCT FILM'));
write('work/site.css',read('work/site.css')+`
/* Kindlecare wordmark and film caption */
.brand{white-space:nowrap}
.filmcopy p{max-width:20ch;line-height:1.42}
.side .brand{font-size:clamp(16px,1.65vw,21px);margin-left:0}
.side .brand svg{width:1.35em;height:1.35em}
@media(max-width:600px){.filmcopy p{max-width:17ch}h1>span{display:block}h1{font-size:10.7vw}}
@media(max-width:420px){.nav .brand{font-size:20px;gap:4px}.nav .brand svg{width:27px}.nav .actions{gap:6px}.nav{padding-inline:8px}.modalbar span{font-size:10px}.modalbar{gap:6px}.modalbar .brand{font-size:16px}}
`);
write('work/README.md',read('work/README.md').replaceAll('Orvia',brand.name).replace(/^.*Change the temporary product label.*$/m,'- The approved name, tagline and brand meaning live in `brand.json`. Keep this file as the source of truth for future creative work.').replace('source/index.html','source/template.html').replaceAll('source/index.html','source/template.html').replace('# Kindlecare marketing page','# Kindlecare marketing page\n\n**'+brand.tagline+'**\n\n'+brand.meaning));
write('work/testenv/test.cjs',read('work/testenv/test.cjs').replaceAll('Orvia',brand.name));
const guide='outputs/Clinical-SaaS-Storyboard.html';
write(guide,read(guide).replace('Use one replaceable working label, “Orvia”. This name has no brand clearance.','Use the approved name Kindlecare and tagline “'+brand.tagline+'” The brand meaning is “'+brand.meaning+'”').replaceAll('Orvia',brand.name).replace('From the first booking to the next visit.',brand.tagline).replace('Clinical SaaS · Design research','Kindlecare · Design research'));
