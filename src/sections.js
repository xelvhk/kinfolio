// Archive, timeline, illustrated book and map.
const byItem = (id) => media.find((m) => m.id === id)
const shortName = (id) => people[id].given.split(' ')[0] || people[id].name
const chip = (id) => `<button class="chip" data-person="${id}">${avatar(id)}${esc(shortName(id))}</button>`
const chips = (ids) => '<div class="chips">' + ids.map(chip).join('') + '</div>'
const eventDate = (e) => (e.date ? esc(date(e.date)) : 'Без даты')
const eventTitle = (e) => names[e.type] + (e.value ? ' · «' + esc(e.value) + '»' : '')
function eventRow(e, showPeople = false) {
  return `<div class="record"><strong>${eventDate(e)}</strong> · ${eventTitle(e)}${e.place ? '<div>' + esc(e.place) + '</div>' : ''}<small>${esc(eventSource(e))}</small>${showPeople ? e.ids.map((id) => personRow(id)).join('') : ''}</div>`
}
const docZoom = {}
function openMedia(id) {
  const m = byItem(id),
    i = media.indexOf(m)
  const note =
    m.note ||
    (m.conflict
      ? 'Один снимок привязан к двум разным людям. Нужно проверить, кто изображён.'
      : 'Фотография из семейного альбома. Привязка сохранена по карточке древа.')
  state.media = i
  const extra = stories.filter((s) => s.items.includes(id))
  const chapterLinks = extra
    .map(
      (s) =>
        `<button class="row" data-chapter="${stories.indexOf(s)}">${icon('list')}${esc(s.title)}${icon('next')}</button>`,
    )
    .join('')
  const detail = claims
    .filter((c) => c.source.startsWith(id))
    .map((c) => `<div class="record">${esc(c.value)}<small>${esc(c.note)}</small></div>`)
    .join('')
  const related = m.conflict
    ? media.filter((other) => m.src === other.src).flatMap((other) => other.ids)
    : m.ids
  show(
    viewer,
    `<div class="frame"><div class="canvas scan"><img class="sheet" alt="${m.title}" src="${imageOf(m)}"></div>
 <small class="counter">${i + 1}　/　${media.length}</small>${act('prev', icon('back'), 'Предыдущий материал', 'prev round')}${act('next', icon('next'), 'Следующий материал', 'next round')}
 <em>${esc(people[m.ids[0]].name)}</em>${zoomBar(true)}</div>
 <div class="viewer-buttons">${act('info', icon('list'), 'Показать или скрыть описание', 'round')}${closeBtn()}</div>
 <aside><div class="bar"><small>${m.id} · ${m.region ? (m.region === 'upper' ? 'Верхний документ' : 'Нижний документ') : 'Семейный архив'}</small></div>
 <h2>${m.title}</h2><p>${esc(note)}</p>${m.caption ? '<small>' + esc(m.caption) + '</small>' : ''}
 ${detail ? '<details><summary>Чтение документа</summary>' + detail + '</details>' : ''}
 ${chapterLinks ? '<h4>В книге</h4>' + chapterLinks : ''}<h4>${m.conflict ? 'Спорная привязка' : 'Люди'}</h4>${related.map((id) => personRow(id)).join('')}
 ${
   m.region
     ? '<h4>На том же снимке</h4>' +
       media
         .filter((other) => m !== other && m.src === other.src)
         .map(
           (other) =>
             `<button class="row" data-media="${other.id}">${other.id} · ${esc(people[other.ids[0]].name)} ${icon('next')}</button>`,
         )
         .join('')
     : ''
 }</aside>`,
  )
  Object.assign(docZoom, { dx: 0, dy: 0, scale: 1 })
  setupCanvas($('.scan'), true)
}
function archive() {
  if (edition.imported) return familyIndex()
  const grid = state.archive === 'all'
  chromeUI(grid ? zoomBar() : '', tabs({ all: 'Галерея', index: 'Указатель' }, state.archive))
  stage.innerHTML = grid
    ? '<div class="gallery">' + media.map(photo).join('') + '</div>'
    : '<div class="index">' +
      [...media]
        .sort((a, b) => people[a.ids[0]].name.localeCompare(people[b.ids[0]].name, 'ru'))
        .map(
          (m) =>
            `<button data-media="${m.id}" class="row"><img class="${m.region || ''}" alt="" src="${imageOf(m)}"><span>${esc(people[m.ids[0]].name)}<small>${m.id} · ${m.title}${m.conflict ? ' · Проверить подпись' : ''}</small></span>${icon('next')}</button>`,
        )
        .join('') +
      '</div>'
  if (grid) resizeItems()
}
function resizeItems() {
  stage.style.setProperty('--mag', state.scale)
  if ($('footer .percent')) $('footer .percent').textContent = Math.round(state.scale * 100) + '%'
}
function timeline() {
  chromeUI(zoomBar(), edition.imported ? '' : tabs({ stories: 'Истории', events: 'Все события' }, state.time))
  const items = state.time === 'stories' ? stories : [...events].sort((a, b) => eventOrder(a) - eventOrder(b))
  stage.innerHTML = '<div class="timeline">' + (items.length ? '' : '<h2>В файле нет событий</h2>') + '</div>'
  appendBatch($('.timeline'), items, (s, i) => {
    const m = s.items ? byItem(s.items[0]) : portrait(s.ids[0])
    const content = s.items
      ? `<button data-chapter="${i}"><h2>${s.title}</h2></button><p>${s.text[0]}</p>`
      : `<small>${eventDate(s)} · ${eventTitle(s)}</small><h2>${s.ids.map((id) => esc(people[id].name)).join(' и ')}</h2><p>${esc(s.place)}</p><small>${esc(eventSource(s))}</small>`
    return `<article class="event"><time>${s.year || '—'}</time><div class="illustration">${m ? photo(m) : '<span class="monogram">' + esc(initials(people[s.ids[0]])) + '</span>'}</div><div>${content}${chips(s.ids)}</div></article>`
  })
  resizeItems()
}
function eventOrder(e) {
  const parts = e.date.split(' ')
  return (
    (e.year || 10000) * 10000 +
    100 * (months.indexOf(parts.at(-2)) + 1) +
    (parts.length === 3 ? Number(parts[0]) || 0 : 0)
  )
}
function book() {
  if (edition.imported) return familyBook()
  chromeUI(act('print', icon('print') + 'Печать / PDF', '', 'glass pill'))
  stage.innerHTML = `<div class="book"><h1>История нашей семьи</h1>${stories
    .map(
      (s, i) => `<article id="ch${i}">
 <em>${s.branch} · Глава ${i + 1} · ${s.year}</em><h2>${s.title}</h2>
 ${s.text.map((p) => '<p>' + p + '</p>').join('')}${vignette(s)}
 <div class="album">${s.items
   .map((item) => {
     const m = byItem(item)
     return `<figure>${photo(m)}<figcaption>${m.id} · ${esc(m.region ? m.title : people[m.ids[0]].name)}</figcaption></figure>`
   })
   .join('')}</div>
 <small>${s.source}</small>${chips(s.ids)}</article>`,
    )
    .join(
      '',
    )}</div><div class="markers">${stories.map((s, i) => `<button data-chapter="${i}" aria-label="Глава ${i + 1}" title="${s.title}"></button>`).join('')}</div>`
  stage.onscroll = () => {
    const idx = stories.findLastIndex(
      (s, i) => $('#ch' + i).getBoundingClientRect().top <= innerHeight * 0.45,
    )
    document
      .querySelectorAll('.markers button')
      .forEach((el, i) => el.classList.toggle('active', i === Math.max(0, idx)))
  }
  stage.onscroll()
}

// Points are contemporary geographic references, not reconstructed home addresses.
const eras = ['Все годы', 'До 1917', '1917 – 1945', '1946 – 1991', 'После 1991', 'Без года']
function relevant(i) {
  return (edition.imported ? locations[i][3] : events)
    .filter(
      (e) =>
        (edition.imported || locations[i][3].test(e.place)) &&
        [
          true,
          e.year && e.year < 1917,
          e.year >= 1917 && e.year <= 1945,
          e.year >= 1946 && e.year <= 1991,
          e.year > 1991,
          !e.year,
        ][state.era],
    )
    .sort((a, b) => eventOrder(a) - eventOrder(b))
}
const project = (lon, lat) => [
  (lon - 40) * 20,
  20 *
    (68 - (180 / Math.PI) * Math.asinh(Math.tan((Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180))),
]
function mapLayers() {
  return terrain.map((d, i) => `<path class="layer${i}" d="${d}"/>`).join('')
}
function places() {
  chromeUI('<div class="glass">' + pill('era', 'clock', eras[state.era]) + '</div>' + zoomBar())
  const labels = edition.imported
    ? []
    : [
        ['Москва', 37.62, 55.75],
        ['Минск', 27.57, 53.9],
        ['Казань', 49.1, 55.79],
        ['Рига', 24.1, 56.95],
        ['Пермь', 56.25, 58],
        ['Самара', 50.12, 53.2],
        ['Хельсинки', 24.94, 60.17],
        ['Киев', 30.5, 50.45],
      ]
  const coords = locations.filter(([, x]) => Number.isFinite(x)).map(([, x, y]) => project(x, y))
  let box = [-430, -225, 860, 490]
  if (edition.imported) {
    if (coords.length) {
      const xs = coords.map((c) => c[0]),
        ys = coords.map((c) => c[1])
      const left = Math.min(...xs),
        right = Math.max(...xs),
        top = Math.min(...ys),
        down = Math.max(...ys)
      const w = Math.max(140, (right - left) * 1.5),
        h = Math.max(110, (down - top) * 1.9)
      box = [(left + right - w) / 2, (top + down - h) / 2, w, h]
    } else box = [-4400, -1100, 7200, 5200]
  }
  state.mapBox = box
  // Add reference towns with enough room for names around the family's pins.
  if (edition.imported && coords.length) {
    const [x0, y0, w, h] = box
    const occupied = new Set()
    const key = (x, y) => Math.floor(((x - x0) / w) * 7) + '/' + Math.floor(((y - y0) / h) * 7)
    for (const [x, y] of coords) occupied.add(key(x, y))
    for (const [[name], lon, lat] of cities.slice().reverse()) {
      const [x, y] = project(lon, lat)
      if (x < x0 - w * 0.2 || x > x0 + w * 1.2 || y < y0 || y > y0 + h || occupied.has(key(x, y))) continue
      if (coords.some(([a, b]) => Math.abs(a - x) < w * 0.085 && Math.abs(b - y) < h * 0.1)) continue
      if (labels.some(([, u, v]) => Math.abs(lon - u) * 20 < w * 0.12 && Math.abs(lat - v) * 20 < h * 0.07))
        continue
      occupied.add(key(x, y))
      labels.push([name, lon, lat])
    }
  }
  const pins = locations
    .map(([title, x, y, re, detail, side], i) => {
      const count = relevant(i).length
      return count && Number.isFinite(x)
        ? `<button class="pin ${side}" data-place="${i}" title="${esc(title)} · ${esc(detail)}"><b>${count}</b><span>${esc(title.split(',')[0] || title)}</span></button>`
        : ''
    })
    .join('')
  stage.innerHTML = `<div class="canvas map"><svg class="sheet" viewBox="${box.join(' ')}" preserveAspectRatio="xMidYMid meet"><g>${mapLayers()}</g>${labels
    .filter(([city]) => !locations.some(([name]) => name === city))
    .map(
      ([s, x, y]) =>
        `<text style="font-size:${edition.imported ? box[2] / 88 : 8}px" transform="translate(${project(x, y)})">${esc(s)}</text>`,
    )
    .join('')}</svg>${pins}</div>
 <div class="credit">${act('gazetteer', icon('list') + (edition.imported ? 'На карте · ' + coords.length + ' из ' + locations.length : 'Места и точность'), '', 'glass pill')}<small>Natural Earth</small></div>${pins ? '' : '<div class="empty">' + (locations.length && !coords.length ? act('gazetteer', 'Укажите координаты мест вручную ' + icon('next')) : locations.length ? 'В этот период нет точек на карте' : 'В файле нет мест событий') + '</div>'}`
  setupCanvas($('.map'), false)
}
function repositionPoints() {
  const [left, top, w, h] = state.mapBox
  const fit = Math.min(stage.clientWidth / w, stage.clientHeight / h) * state.scale
  for (const el of stage.querySelectorAll('.pin')) {
    const [, lon, lat] = locations[el.dataset.place]
    const [x, y] = project(lon, lat)
    el.style.transform = `translate(${(x - left - w / 2) * fit + state.dx}px,${(y - top - h / 2) * fit + state.dy}px)`
  }
}
function gazetteer() {
  drawer(
    'География',
    `<h2>Места семьи</h2><p>Числа показывают количество событий. ${edition.imported ? 'Приблизительные точки найдены по названию в автономном справочнике. Проверьте совпадение и укажите координаты при необходимости.' : 'Сельские записи сгруппированы по ближайшему ориентиру или административному центру.'} Названия из источника сохранены в карточках.</p><h4>${eras[state.era]}</h4>` +
      locations
        .map(([title, x, y, re, detail], i) =>
          relevant(i).length
            ? `<button class="row" data-place="${i}"><span>${esc(title)} · ${relevant(i).length}<small>${detail}</small></span>${icon('next')}</button>`
            : '',
        )
        .join('') +
      '<p>Картографическая основа · Natural Earth 1:50m. Границы даны для общей ориентации.</p>',
  )
}
function place(i) {
  const loc = locations[i]
  drawer(
    eras[state.era],
    `<h2>${esc(loc[0])}</h2><p>${esc(loc[4])}${Number.isFinite(loc[1]) ? ' · ' + loc[2] + ', ' + loc[1] : ''}</p>${edition.imported ? `<button class="pill soft" data-coord="${i}">${icon('pin')}Указать координаты</button>` : ''}${relevant(
      i,
    )
      .map((e) => eventRow(e, true))
      .join('')}`,
  )
}
window.addEventListener('resize', () => {
  if ($('.map')) repositionPoints()
})
