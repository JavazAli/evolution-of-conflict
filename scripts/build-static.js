import fs from 'node:fs/promises';
await fs.rm('dist',{recursive:true,force:true});await fs.mkdir('dist');for(const item of ['index.html','admin','live','demo','css','js','assets'])await fs.cp(item,`dist/${item}`,{recursive:true});await fs.writeFile('dist/.nojekyll','');console.log('Static distribution ready: dist');
