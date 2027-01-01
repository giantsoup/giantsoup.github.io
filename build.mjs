import { createHash } from 'node:crypto'
import { chromium } from 'playwright'
import { mkdir, writeFile, readFile, copyFile } from 'node:fs/promises'

const owner = 'giantsoup'
const labels = {
  'hangul-ink-lab-demo': ['Hangul Ink Lab', 'Practice writing Hangul and see how each stroke compares with the model.'],
  'hangul-listening': ['Hangul Listening', 'Compare Korean audio clips in a blind listening test.'],
  'little-fixes': ['Little Fixes', 'Repair tiny circuits in a hands-on electronics game.'],
  'ocarina-tuner': ['Ocarina Tuner', 'Tune an alto C ocarina and practice with live pitch feedback and fingerings.'],
  'quiet-hands': ['Quiet Hands', 'Learn partner massage with illustrated lessons and silent timers.'],
  'roman-forum-3d': ['Roman Forum 3D', 'Walk through the Roman Forum and Palatine Hill in English or Polish.'],
  'rome-2026': ['Rome 2026', 'A four-day guide to exploring Rome.']
}
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
async function api(path) {
  const response = await fetch('https://api.github.com/'+path, {signal: AbortSignal.timeout(20000)})
  if (!response.ok) throw Error(path+' '+response.status)
  return response.json()
}
const repos = []
for (let page=1;;page++) {
  const batch = await api('users/'+owner+'/repos?type=owner&per_page=100&page='+page)
  repos.push(...batch.filter(r => !r.private && r.has_pages && r.name.toLowerCase() !== owner+'.github.io'))
  if (batch.length < 100) break
}
if (!repos.length) throw Error('No public sites found')
repos.sort((a,b) => b.created_at.localeCompare(a.created_at))
await mkdir('dist/images',{recursive:true})
const browser = await chromium.launch()
const previews = []
async function card(repo) {
  const {name,html_url,description} = repo
  const [title,summary] = labels[name] ?? [name.replaceAll('-',' '),description || 'View this project on GitHub Pages.']
  const url = 'https://'+owner+'.github.io/'+name+'/'
  let preview = '<span class="cover">'+escape(title)+'</span>'
  if (name !== 'rome-2026') {
    const page = await browser.newPage({viewport:{width:1080,height:675}, reducedMotion:'reduce'})
    try {
      const response = await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000})
      if (!response?.ok()) throw Error('HTTP '+response?.status())
      await page.waitForLoadState('load',{timeout:12000}).catch(()=>{})
      await page.waitForTimeout(2400)
      const robots = await page.locator('meta[name="robots" i]').evaluateAll(nodes=>nodes.map(n=>n.content).join(','))
      if (!/noindex|noimageindex|none/i.test(robots+response.headers()['x-robots-tag'])) {
        const src = 'images/'+name+'.jpg'
        await page.screenshot({path:'dist/'+src,quality:83,animations:'disabled',timeout:12000})
        previews.push('/'+src)
        preview = '<img src="'+src+'" width="1080" height="675" alt="">'
      }
    } catch(error) { console.warn(name,error.message) }
    finally { await page.close() }
  }
  console.log(name,preview.startsWith('<img')?'captured':'cover')
  return `<article><a href="${url}" class="project">${preview}<h2>${escape(title)}<svg aria-hidden="true"><use href="#arrow"/></svg></h2></a>
    <p>${escape(summary)}</p><a class="source" href="${escape(html_url)}" aria-label="Source for ${escape(title)}"><svg aria-hidden="true"><use href="#code"/></svg>Source</a></article>`
}
const template = await readFile('template.html','utf8')
const sizes = [180,192,512]
async function icons() {
  const page = await browser.newPage()
  await page.setContent(template.split('<script>')[0])
  const logo = await page.locator('strong svg').evaluate(svg => svg.outerHTML)
  await page.setContent(`<style>body{margin:0;background:#faf9f5;color:#c44226;display:grid;place-items:center;height:100vh}svg{width:68%}</style>${logo}`)
  for (const size of sizes) {
    await page.setViewportSize({width:size,height:size})
    await page.screenshot({path:'dist/icon-'+size+'.png'})
  }
  await page.close()
}
const cards = []
try {
  await icons()
  for (let i=0;i<repos.length;i+=3) cards.push(...await Promise.all(repos.slice(i,i+3).map(card)))
} finally { await browser.close() }
await writeFile('dist/index.html', template.replace('<!-- count -->', String(cards.length)).replace('<!-- projects -->',()=>cards.join('\n')))
for (const file of ['style.css','manifest.webmanifest']) await copyFile(file,'dist/'+file)

const files = ['/','/style.css','/manifest.webmanifest',...sizes.map(size => '/icon-'+size+'.png'),...previews.sort()]
const worker = await readFile('sw.js','utf8')
const hash = createHash('sha256').update(worker)
for (const path of files) hash.update(path).update(await readFile(path==='/' ? 'dist/index.html' : 'dist'+path))
const config = `const BUILD_ID = "${hash.digest('hex')}"\nconst DIRECTORY_FILES = ${JSON.stringify(files)}\n`
await writeFile('dist/sw.js',config+worker)
