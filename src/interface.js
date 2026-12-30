const $ = (q) => document.querySelector(q)
let people, events, media, assets, claims, graph, catalog, edition, locations, stories, leads, vignette
const stage = $('#stage'),
  topBar = $('#top'),
  bottom = $('footer'),
  panel = $('#panel'),
  modal = $('#modal'),
  viewer = $('#viewer')
const state = {}
function resetView() {
  state.resizeObserver?.disconnect()
  for (const key of Object.keys(state)) delete state[key]
  Object.assign(state, {
    view: 'tree',
    root: edition.root,
    depth: edition.depth,
    layout: 'fan',
    person: null,
    trail: [],
    archive: 'all',
    time: 'stories',
    era: 0,
    scale: 1,
    dx: 0,
    dy: 0,
  })
}
const titles = { tree: 'Древо', archive: 'Архив', time: 'Хроника', places: 'Места', book: 'Книга' }
const names = {
  ...eventLabels,
  BIRT: 'Рождение',
  DEAT: 'Смерть',
  MARR: 'Брак',
  ADOP: 'Усыновление / удочерение',
  RESI: 'Проживание',
  DIV: 'Расторжение брака',
  OCCU: 'Занятие',
  MISS: 'Возможно, пропал без вести',
}
const paths = {
  open: 'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6',
  down: 'm6 9 6 6 6-6',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  close: 'M5 5l14 14M5 19 19 5',
  next: 'm9 5 7 7-7 7',
  back: 'm15 5-7 7 7 7',
  print: 'M6 9V3h12v6M6 17H2V9h20v8h-4M6 14h12v7H6z',
  focus: 'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6',
  fit: 'M9 3v6H3m12-6v6h6M3 15h6v6m12-6h-6v6',
  fan: 'M2 16a10 10 0 0 1 20 0l-7 2a3 3 0 0 0-6 0zM12 6v8M5 9l5 6m9-6-5 6',
  tree: 'M8 3H3v5h5zM21 3h-5v5h5zM9 16h6v5H9zM5 8v4h14V8m-7 4v4',
  layers: 'm2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
  edit: 'M4 16 16 4l4 4L8 20H4zM14 6l4 4',
  menu: 'M4 6h16M4 12h16M4 18h16',
  target: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 2v4m0 12v4M2 12h4m12 0h4',
  download: 'M4 16v5h16v-5M12 3v13m-5-5 5 5 5-5',
  check: 'm4 12 5 5L20 6',
  pin: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  clock: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M12 6v6l4 3',
  list: 'M7 5h14M7 12h14M7 19h14M3 5h.2M3 12h.2M3 19h.2',
}
const icon = (n) =>
  '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="' + paths[n] + '"/></svg>'
const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
const norm = (s) => s.toLowerCase().replaceAll('ё', 'е').trim()
const act = (a, html, label = '', cl = '') =>
  `<button data-act="${a}" class="${cl}" ${label ? 'aria-label="' + esc(label) + '" title="' + esc(label) + '"' : ''}>${html}</button>`
const closeBtn = () => act('close', icon('close'), 'Закрыть', 'round')
const pill = (a, n, title) => act(a, icon(n) + title + icon('down'), '', 'pill')
const tabs = (items, on) =>
  '<div class="tabs">' +
  Object.entries(items)
    .map(([v, t]) => `<button data-act="${v}" aria-pressed="${v === on}">${t}</button>`)
    .join('') +
  '</div>'
const year = (s) => s?.match(/\d{4}/)?.[0] || ''
function span(p) {
  const birth = year(p.birth),
    death = year(p.death)
  if (!birth) return death ? '† ' + death : ''
  return death ? birth + ' – ' + death : birth
}
const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')
function date(s) {
  const endings = /^[A-Z]{3} /.test(s)
    ? 'январь февраль март апрель май июнь июль август сентябрь октябрь ноябрь декабрь'
    : 'января февраля марта апреля мая июня июля августа сентября октября ноября декабря'
  const qualifiers = {
    ABT: 'около',
    BEF: 'до',
    AFT: 'после',
    BET: 'между',
    AND: 'и',
    FROM: 'с',
    TO: 'по',
    CAL: 'расчётно',
    EST: 'примерно',
  }
  return s
    .replace(/\b(?:ABT|BEF|AFT|BET|AND|FROM|TO|CAL|EST)\b/g, (k) => qualifiers[k])
    .replace(/\b[A-Z]{3}\b/g, (m) => endings.split(' ')[months.indexOf(m)] || m)
}
const own = (id) => media.filter((m) => m.ids.includes(id))
const portrait = (id) => own(id).find((m) => m.portrait && !m.conflict)
const imageOf = (m) => assets[m.src]
function initials(p) {
  return p.name
    .replace(/[()?]/g, '')
    .split(/ +/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
}
function avatar(id) {
  const m = portrait(id)
  return m
    ? `<img class="avatar" alt="" src="${imageOf(m)}">`
    : `<span class="avatar">${esc(initials(people[id]))}</span>`
}
function personRow(id, sub = '', action = 'person') {
  const p = people[id],
    years = span(p)
  const info = [sub, years]
    .filter(Boolean)
    .map((value) => '<small>' + esc(value) + '</small>')
    .join('')
  const ref = p.ref || '@' + id + '@'
  return `<button class="row personRow" data-${action}="${id}" title="${esc(action === 'start' && id === edition.root ? 'Больше всего известных предков' : ref)}">${avatar(id)}<span>${esc(p.name)}${info}</span>${icon('next')}</button>`
}
function photo(m) {
  return `<button ${m.conflict ? 'data-conflict' : ''} data-media="${m.id}" aria-label="${esc(m.title + ', ' + people[m.ids[0]].name + ', ' + m.id)}"><img class="${m.region || ''}" alt="" src="${imageOf(m)}"></button>`
}
function show(dialog, html, reset = true) {
  if (dialog !== panel && panel.open) state.returnToPanel = { dialog, scroll: panel.scrollTop }
  for (const other of [modal, panel, viewer]) if (other !== dialog && other.open) other.close()
  const before = dialog.scrollTop
  dialog.innerHTML = html
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = reset ? 0 : before
}
let toastTimer
function notify(msg) {
  const t = $('#toast')
  t.textContent = msg
  t.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => t.classList.remove('on'), 3200)
}
const views = () =>
  Object.entries(titles)
    .map(([k, v]) => `<button data-view="${k}" aria-pressed="${state.view === k}">${v}</button>`)
    .join('')
function zoomBar(doc = false) {
  const key = doc ? 'doc' : ''
  return `<div class="glass zoom">${act(key + 'minus', icon('minus'), 'Уменьшить')}${act(key + 'reset', '100%', 'Вписать в окно', 'percent')}${act(key + 'plus', icon('plus'), 'Увеличить')}</div>`
}
function chromeUI(extra = '', center = '') {
  topBar.innerHTML = `<div class="left">${act('menu', edition.title + ' ' + icon('down'), 'Меню древа', 'brand glass')}${act('leave', icon(edition.imported ? 'close' : 'open'), edition.imported ? 'Закрыть древо' : 'Открыть свой GEDCOM', 'round glass')}</div>${center ? '<div class="center glass">' + center + '</div>' : ''}<div class="right">${state.view === 'archive' && edition.imported ? '' : act('search', icon('search') + '<span>Поиск</span>', 'Поиск по древу', 'glass search')}${act('new', icon('plus'), 'Добавить запись', 'glass round')}</div>`
  bottom.innerHTML = `<nav class="tabs glass" aria-label="Разделы">${views()}</nav><div class="tools">${extra}${act('full', icon(document.fullscreenElement ? 'fit' : 'focus'), 'Полный экран', 'round glass full')}</div>`
}
function pop(title, body) {
  show(modal, `<div class="bar"><h2>${esc(title)}</h2>${closeBtn()}</div>${body}`)
}
function drawer(title, body) {
  show(
    panel,
    `<div class="bar">${state.trail.length > 1 ? act('back', icon('back'), 'Назад', 'round') : ''}<small>${esc(title)}</small>${closeBtn()}</div><div class="inside">${body}</div>`,
  )
}
function search() {
  pop(
    'Поиск',
    `<label class="input">${icon('search')}<input id="query" autocomplete="off" placeholder="Имя, фамилия, место или год" aria-label="Поиск"></label><div id="results"></div>`,
  )
  $('#query').focus()
  $('#query').oninput = () => {
    const q = norm($('#query').value).split(/\s+/)
    const matches = Object.keys(people)
      .filter((id) => {
        const p = people[id]
        const hay = norm(
          [
            p.name,
            p.ref || id,
            p.birth,
            p.death,
            ...(p.events || events.filter((e) => e.ids.includes(id))).map((e) => e.place),
          ].join(' '),
        )
        return q.every((w) => hay.includes(w.replaceAll('@', '')))
      })
      .sort((a, b) => people[a].name.localeCompare(people[b].name, 'ru'))
    const results = $('#results')
    results.innerHTML = matches.length ? '' : '<p>Совпадений нет. Попробуйте часть фамилии.</p>'
    results.scrollTop = 0
    appendBatch(results, matches, (id) => personRow(id))
  }
  $('#query').oninput()
}
