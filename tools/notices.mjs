import {copyFileSync,writeFileSync} from 'node:fs'
for (const file of ['LICENSE','THIRD_PARTY_NOTICES.txt','THREE-LICENSE.txt'])copyFileSync(file,'dist/'+file)
writeFileSync('dist/.nojekyll','')
