import { readdir,readFile,writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const paths = name => fileURLToPath(new URL(name,import.meta.url))
const dist = paths('../dist/')
const native = paths('../../MyApp/DistrictWrap.html')
const text = path => readFile(path,'utf8')
const mime = {webp:'image/webp',png:'image/png',jpg:'image/jpeg',mp3:'audio/mpeg',woff2:'font/woff2'}
const dataURL = async (path,ext) => `data:${mime[ext]};base64,${(await readFile(path)).toString('base64')}`

async function embed(folder) {
  const entries = await readdir(dist+folder,{withFileTypes:true})
  return Object.fromEntries(await Promise.all(entries.filter(e=>e.isFile() && mime[e.name.split('.').at(-1)])
    .map(async ({name})=>{
      const ext=name.split('.').at(-1)
      return [name.slice(0,-ext.length-1), await dataURL(dist+folder+'/'+name,ext)]
    })))
}

let html = await text(dist+'index.html')
const css = html.match(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/)
const js = html.match(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/)
if (!css || !js) throw Error('The Vite build did not contain the expected entry files')
let styles = await text(dist+css[1])
const fonts = [...new Set(styles.match(/unbounded-[\w\-]+\.woff2|[\w-]+\.woff2/g))]
for (const name of fonts) styles = styles.replaceAll(`url(./${name})`,`url(${await dataURL(dist+'assets/'+name,'woff2')})`)
const assets = await embed('assets/heroes')
const audio = await embed('audio')
const main = (await text(dist+js[1])).replace(/<\/script/gi,'<\\/script')
html = html.replace(js[0],'').replace(css[0],()=>`<style>${styles}</style>`)
html = html.replace('</body>',()=>`<script>window.__REWIND_ART__=${JSON.stringify(assets)};window.__REWIND_AUDIO__=${JSON.stringify(audio)};</script><script>${main}</script></body>`)
await writeFile(native,html)
console.log(`Bundled District Rewind ${Object.keys(assets).length} images and ${Object.keys(audio).length} audio files for iOS`)
