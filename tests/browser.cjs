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
    await page.goto(url, { timeout: 45000 })
    await shot('opening')
    await page.setViewportSize({ width: 390, height: 844 })
    assert.equal(await page.locator('.mast').count(), 1)
    assert.equal(await page.getByText('Посмотреть пример', { exact: true }).count(), 1)
    await shot('openingMobile')
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [768, 1024],
      [1280, 720],
    ]) {
      await page.setViewportSize({ width, height })
      assert.ok(await page.evaluate(() => document.querySelector('#stage').scrollWidth <= innerWidth))
      assert.ok(
        await page.evaluate(
          () => document.querySelector('[data-act=chooseFile]').getBoundingClientRect().bottom <= innerHeight,
        ),
      )
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    // All assets must already be present. Record even unsuccessful network attempts.
    const network = []
    page.on('request', (req) => {
      if (!req.url().startsWith('data:')) network.push(req.resourceType())
    })
    await page.context().setOffline(true)
    const open = (content) =>
      page.setInputFiles('#ged', {
        name: 'example.ged',
        mimeType: 'text/plain',
        buffer: Buffer.from(content),
      })
    await open('empty file')
    await page.locator('#status:not(:empty)').waitFor()
    await open(`0 HEAD
1 CHAR UTF-8
0 @P1@ INDI
1 NAME Нина /ТестоваяЗапись/
1 NOTE Только для себя
1 BIRT
2 DATE 12 MAY 1980
2 PLAC Москва, Россия
2 SOUR <img src="https://invalid.invalid/x">
1 OBJE
2 FILE https://invalid.invalid/picture.jpg
0 @P2@ INDI
1 NAME Отец
1 BIRT
2 DATE ABT 1954
2 PLAC Поле <svg onload="throw 1">
3 MAP
4 LATI N56
4 LONG E40
0 @P3@ INDI
1 NAME Мать
1 RESI
2 PLAC Загадочное место
0 @G1@ FAM
1 HUSB @P2@
1 WIFE @P3@
1 CHIL @P1@
1 MARR
2 DATE 1975
0 TRLR`)
    await page.waitForSelector('#suggested button')
    await shot('pickRoot')
    assert.equal(await page.locator('[data-start]').count(), 3)
    await page.fill('#rootQuery', 'Нина')
    assert.equal(await page.locator('[data-start]:visible').count(), 1)
    await page.fill('#rootQuery', '')
    await click('#suggested button')
    assert.equal(await page.locator('#fan [data-person]').count(), 3)
    await click('#fan .hub')
    await click('#panel [data-act=sources]')
    assert.equal(await page.locator('#panel img').count(), 0)
    await click('#panel [data-act=edit]')
    assert.equal(await page.locator('dialog[open]').count(), 1)
    await page.keyboard.press('Escape')
    await page.waitForSelector('#panel[open]')
    assert.equal(await page.locator('#panel [data-act=sources]').getAttribute('aria-pressed'), 'true')
    await click('#panel [data-act=edit]')
    await page.fill('textarea[name=bio]', 'Пример рассказа')
    await click('#entry button')
    await page.keyboard.press('Escape')
    await click('[data-view=archive]')
    await shot('directory')
    await page.fill('#filter', 'Только для')
    assert.equal(await page.locator('#entries .row').count(), 1)
    await click('[data-view=time]')
    assert.deepEqual(await page.locator('.event time').allTextContents(), [
      'около 1954',
      '1975',
      '12 мая 1980',
      'Без даты',
    ])
    assert.equal((await page.innerText('.timeline')).split('ТестоваяЗапись').length, 2)
    await shot('chronicle')
    await click('[data-view=places]')
    assert.equal(await page.locator('.pin').count(), 2)
    await shot('mapImport')
    await click('[data-act=gazetteer]')
    await page.locator('#panel .row').filter({ hasText: 'Загадочное' }).click()
    await click('[data-coord]')
    assert.equal(await page.locator('dialog[open]').count(), 1)
    await page.fill('#near', 'Казань')
    await click('#nearby button')
    assert.ok(await page.inputValue('[name=lat]'))
    await page.fill('[name=lat]', '57.5')
    await page.fill('[name=lon]', '39')
    await click('#coords button')
    assert.equal(await page.locator('.pin').count(), 3)
    await click('[data-view=book]')
    assert.equal(await page.locator('.bio').count(), 3)
    assert.match(await page.innerText('.draft'), /Пример рассказа/)
    assert.doesNotMatch(await page.innerText('.draft'), /Только для себя/)
    await shot('draft')
    if (process.env.SHOTS) await page.pdf({ path: process.env.SHOTS + '/draft.pdf', preferCSSPageSize: true })
    await page.check('#withNotes')
    assert.match(await page.innerText('.draft'), /Только для себя/)
    await page.setViewportSize({ width: 390, height: 844 })
    for (const view of ['time', 'places', 'archive', 'tree', 'book']) {
      await click('[data-view=' + view + ']')
      assert.ok(await page.evaluate(() => document.querySelector('#stage').scrollWidth <= innerWidth), view)
    }
    await shot('draftMobile')
    assert.equal(page.url(), url)
    await click('#top [data-act=leave]')
    await click('[data-act=welcome]')
    assert.doesNotMatch(await page.content(), /Только для себя|Пример рассказа|ТестоваяЗапись/)
    assert.deepEqual(
      await page.evaluate(() => [
        localStorage.length,
        sessionStorage.length,
        document.querySelector('#ged').files.length,
      ]),
      [0, 0, 0],
    )
    await page.evaluate(() => {
      const dataTransfer = new DataTransfer()
      dataTransfer.items.add(
        new File(['0 @a@ INDI\n1 NAME Alpha\n0 @b@ INDI\n1 NAME Beta\n0 TRLR'], 'tree.ged'),
      )
      document.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }))
    })
    await page.fill('#rootQuery', 'Beta')
    await click('#roots button')
    assert.equal(await page.locator('#fan .hub').getAttribute('aria-label'), 'Beta')
    await click('[data-view=time]')
    assert.equal(await page.locator('.event').count(), 0)
    await click('[data-view=places]')
    assert.equal(await page.locator('.pin').count(), 0)
    await click('[data-view=book]')
    assert.equal(await page.locator('.bio').count(), 1)
    await click('[data-act=everyone]')
    assert.equal(await page.locator('.bio').count(), 2)
    assert.equal(await page.isChecked('#withNotes'), false)
    await click('#top [data-act=leave]')
    assert.deepEqual(network, [])
    await page.setViewportSize({ width: 1440, height: 900 })
    await click('[data-act=demo]')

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
    await click('[data-act=index]')
    assert.equal(new URL(page.url()).hash, '#demo/archive/index')
    await click('[data-act=all]')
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
    await page.context().setOffline(false)
    await page.goto(url + '#demo/archive/index', { timeout: 45000 })
    await page.reload({ timeout: 45000 })
    assert.equal(await page.locator('[data-act=index]').getAttribute('aria-pressed'), 'true')
    await click('#top [data-act=leave]')
    assert.equal(page.url(), url)
    assert.deepEqual(errors, [])
    console.log('Kinfolio · desktop and mobile passed at ' + url)
  } finally {
    await b.close()
  }
})().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
