import {copyFileSync,writeFileSync} from 'node:fs'
for (const file of ['LICENSE','THIRD_PARTY_NOTICES.txt','THREE-LICENSE.txt'])copyFileSync(file,'dist/'+file)
writeFileSync('dist/.nojekyll','')

import {readFileSync,readdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
for(const file of readdirSync('dist/models').filter(f=>f.endsWith('.glb'))){
 const path='dist/models/'+file
 writeFileSync(path+'.gz',gzipSync(readFileSync(path),{level:7}))
}
