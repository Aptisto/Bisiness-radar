import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,realpathSync} from 'node:fs'
import {resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)))
process.chdir(root)
process.umask(0o077)
const [tag,out,mode]=process.argv.slice(2)
if(!/^v\d+\.\d+\.\d+$/.test(tag)||!out||mode&&!['--local-check','--rollback'].includes(mode))throw Error('Use vX.Y.Z OUTPUT_DIRECTORY [--local-check|--rollback]')
const dir=realpathSync(out)
if((dir+sep).startsWith(root+sep))throw Error('Output must be outside Git')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const rev=x=>git('rev-parse','--verify',x+'^{commit}')
const id=rev('refs/tags/'+tag)
if(git('remote','get-url','origin').replace(/\.git$/,'')!=='https://github.com/Aptisto/Bisiness-radar')throw Error('Unexpected origin')
if(git('status','--porcelain'))throw Error('Uncommitted changes')
if(mode!=='--local-check'){
 git('fetch','--no-tags','origin','refs/heads/main:refs/remotes/origin/main')
 const remote=git('ls-remote','--refs','origin','refs/tags/'+tag).split(/\s/)[0]
 if(!remote||remote!==git('rev-parse','refs/tags/'+tag))throw Error('GitHub tag mismatch')
 git('merge-base','--is-ancestor',id,'origin/main')
 if(mode!=='--rollback'&&rev('origin/main')!==id)throw Error('Tag must match origin/main')
}
const manifest=JSON.parse(readFileSync('.openai/hosting.json'))
if(!/^appgprj_[a-z0-9]+$/.test(manifest.project_id)||manifest.d1!=='DB'||manifest.r2!==null)throw Error('Unexpected private Site configuration')
const stage=mkdtempSync(resolve(dir,'radar-'))
process.env.GIT_INDEX_FILE=resolve(stage,'index')
git('read-tree',id)
const blob=git('hash-object','-w','.openai/hosting.json')
git('update-index','--add','--cacheinfo','100644,'+blob+',.openai/hosting.json')
const tree=git('write-tree')
if(git('diff','--name-only',id,tree)!=='.openai/hosting.json')throw Error('Unexpected deployment changes')
const archive=resolve(stage,'deploy.tar.gz')
git('archive','--format=tar.gz','-o',archive,tree,'.openai/hosting.json','dist/server','drizzle')
const result={tag,github_sha:id,archive,project_id:manifest.project_id}
if(mode!=='--local-check'){
 const parent=rev('refs/remotes/sites/main')
 if(git('show',parent+':.openai/hosting.json')!==readFileSync('.openai/hosting.json','utf8').trim())throw Error('Site mismatch')
 const sha=git('commit-tree',tree,'-p',parent,'-m','Deploy GitHub '+tag+' '+id)
 git('update-ref','refs/deployments/'+tag+'-'+sha,sha)
 result.commit_sha=sha
}
writeFileSync(resolve(stage,'release.json'),JSON.stringify(result,null,2))
console.log(JSON.stringify(result))
