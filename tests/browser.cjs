const assert = require('node:assert/strict')
const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const errors = []
    const page = await b.newPage({ viewport: { width: 1440, height: 900 } })
    const url = process.env.DEMO_URL || 'http://127.0.0.1:4173/'
    page.setDefaultTimeout(4500)
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    page.on('console', (m) => {
      if (['warning', 'error'].includes(m.type())) errors.push(m.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push([r.url(), r.status()])
    })
    page.on('request', (r) => {
      if (!r.url().startsWith(url) && !r.url().startsWith('data:')) errors.push(r.url())
    })
    const click = (sel) => page.locator(sel).first().click()
    const shot = async (label) => {
      if (process.env.SHOTS) {
        await page.evaluate(() =>
          Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))),
        )
        await page.screenshot({ path: process.env.SHOTS + '/' + label + '.png' })
      }
    }
    await page.goto(url)
    assert.equal(await page.locator('#fan [data-person]').count(), 616)
    await shot('preview')
    const count = () => page.locator('#fan .tile-words:visible').count()
    const before = await count()
    for (let n = 0; n < 6; n++) await click('[data-act=plus]')
    assert.ok((await count()) > before)
    await shot('zoom')
    await click('[data-act=reset]')
    await click('#fan .hub')
    await click('[data-act=family]')
    await click('#panel [data-person=P2]')
    await click('[data-act=path]')
    await page.keyboard.press('Escape')
    await click('[data-view=archive]')
    await shot('gallery')
    await click('[data-media=A1]')
    await click('[data-act=info]')
    assert.ok(await page.locator('#viewer aside').isHidden())
    await click('[data-act=info]')
    await page.keyboard.press('ArrowRight')
    await shot('sheet')
    await page.keyboard.press('Escape')
    await click('[data-view=time]')
    await click('[data-chapter="1"]')
    assert.equal(await page.locator('.book article').count(), 5)
    await click('[data-view=places]')
    await click('[data-place="0"]')
    await page.keyboard.press('Escape')
    await click('[data-view=tree]')
    await page.setViewportSize({ width: 390, height: 844 })
    for (const v of ['archive', 'book', 'time', 'places', 'tree']) {
      await click('[data-view=' + v + ']')
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    }
    await shot('mobile')
    assert.deepEqual(errors, [])
    console.log('Kinfolio · desktop and mobile passed at ' + url)
  } finally {
    await b.close()
  }
})().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
