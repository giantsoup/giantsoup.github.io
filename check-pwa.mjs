import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { chromium } from 'playwright'

const types = {'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json'}
const server = createServer(async (req,res) => {
  const path = new URL(req.url,'http://localhost').pathname
  const file = path === '/' ? '/index.html' : path
  try {
    const data = await readFile('dist'+file)
    res.writeHead(200,{'Content-Type':types[extname(file)]}).end(data)
  } catch { res.writeHead(404).end() }
})
const browser = await chromium.launch()
try {
  let url = process.argv[2]
  if (!url) {
    await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
    url = 'http://127.0.0.1:'+server.address().port+'/'
  }
  const context = await browser.newContext({viewport:{width:390,height:844}})
  const page = await context.newPage()
  await page.goto(url)
  await page.evaluate(() => {
    navigator.serviceWorker.ready.then(registration => { window.directoryWorker = registration.active })
  })
  await page.waitForFunction(() => window.directoryWorker?.state === 'activated')
  const projects = await page.locator('.project').evaluateAll(links=>links.map(a=>a.href))
  assert(projects.length)
  const cdp = await context.newCDPSession(page)
  const {installabilityErrors:errors} = await cdp.send('Page.getInstallabilityErrors')
  assert.deepEqual(errors,[])
  await page.close()
  await context.setOffline(true)
  const offline = await context.newPage()
  const response = await offline.goto(url)
  assert(response.fromServiceWorker())
  assert.deepEqual(await offline.locator('.project').evaluateAll(links=>links.map(a=>a.href)),projects)
  assert(await offline.evaluate(()=>document.styleSheets[0].cssRules.length > 0))
  assert(await offline.locator('img').evaluateAll(images=>images.every(i=>i.naturalWidth>0)))
  const search = offline.locator('input')
  await search.fill('no-matching-project-831572')
  assert(await offline.locator('#empty').isVisible())
  await search.fill(await offline.locator('h2').first().textContent())
  assert(await offline.locator('article').first().isVisible())
  const sizes = await offline.evaluate(async () => {
    const manifest = await (await fetch(document.querySelector('link[rel=manifest]').href)).json()
    const apple = document.querySelector('link[rel=apple-touch-icon]').href
    return Promise.all([apple,...manifest.icons.map(i=>i.src)].map(async src=>{
      const image = new Image()
      image.src = src
      await image.decode()
      return [image.width,image.height]
    }))
  })
  assert.deepEqual(sizes,[[180,180],[192,192],[512,512]])
  assert.equal(await offline.evaluate(url=>fetch(url).then(()=>true,()=>false),projects[0]),false)
  console.log('Installability, icons, offline launch, previews, search and project isolation passed for',url)
} finally {
  server.close()
  await browser.close()
}
