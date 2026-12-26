import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.goto(process.argv[2] || new URL('./dist/index.html', import.meta.url).href)
  const count = await page.locator('article').count()
  assert(count > 0)
  assert.equal(await page.locator('.source').count(),count)
  assert(await page.locator('img').evaluateAll(images=>images.every(i=>i.naturalWidth>0)))
  for(const width of [1280,768,390,320]){
    await page.setViewportSize({width,height:850})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth))
    if(width===1280) await page.screenshot({path:'/tmp/giantsoup-directory.png',fullPage:true})
  }
  await page.locator('input').fill('ocarina')
  assert.equal(await page.locator('article:visible').count(),1)
  await page.locator('input').fill('zzzzzzzzzzz')
  assert(await page.locator('#empty').isVisible())
  await page.locator('input').fill('')
  assert.equal(await page.locator('article:visible').count(),count)
  console.log(count,'projects,',await page.locator('img').count(),'screenshots')
} finally { await browser.close() }
