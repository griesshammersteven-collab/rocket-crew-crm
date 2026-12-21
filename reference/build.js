// Baut index.html: Logo und Manrope-Schrift (OFL, von @fontsource-variable/manrope) als data:-URLs einbetten.
const fs=require('fs'),path=require('path');
const [src,logo,out]=process.argv.slice(2);
const b64=p=>fs.readFileSync(p).toString('base64');
const fdir=path.join(path.dirname(logo),'fonts');
let s=fs.readFileSync(src,'utf8').replace('__INTRO__',()=>fs.existsSync(path.join(path.dirname(src),'intro.src.html'))?fs.readFileSync(path.join(path.dirname(src),'intro.src.html'),'utf8'):'')
  .replaceAll('__LOGO__','data:image/png;base64,'+b64(logo))
  .replaceAll('__MANROPE_LATIN__','data:font/woff2;base64,'+b64(path.join(fdir,'manrope-latin-wght-normal.woff2')))
  .replaceAll('__MANROPE_EXT__','data:font/woff2;base64,'+b64(path.join(fdir,'manrope-latin-ext-wght-normal.woff2')));
fs.writeFileSync(out,s);
console.log('ok',fs.statSync(out).size);
