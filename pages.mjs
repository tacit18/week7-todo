import {copyFileSync,mkdirSync} from 'node:fs'
for(const path of ['todos','archive','active','import']){
 mkdirSync('dist/'+path,{recursive:true})
 copyFileSync('dist/index.html','dist/'+path+'/index.html')
}
copyFileSync('dist/index.html','dist/404.html')
