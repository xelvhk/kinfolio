// Archive, timeline, illustrated book and map.
const byItem = (id) => media.find((m) => m.id === id)
const shortName = (id) => people[id].given.split(' ')[0] || people[id].name
const chip = (id) => `<button class="chip" data-person="${id}">${avatar(id)}${esc(shortName(id))}</button>`
const chips = (ids) => '<div class="chips">' + ids.map(chip).join('') + '</div>'
const eventDate = (e) => (e.date ? esc(date(e.date)) : 'Без даты')
const eventTitle = (e) => names[e.type] + (e.value ? ' · «' + esc(e.value) + '»' : '')
function eventRow(e, showPeople = false) {
  return `<div class="record"><strong>${eventDate(e)}</strong> · ${eventTitle(e)}${e.place ? '<div>' + esc(e.place) + '</div>' : ''}<small>${eventSource(e)}</small>${showPeople ? e.ids.map((id) => personRow(id)).join('') : ''}</div>`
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
  chromeUI(zoomBar(), tabs({ stories: 'Истории', events: 'Все события' }, state.time))
  const items = state.time === 'stories' ? stories : [...events].sort((a, b) => eventOrder(a) - eventOrder(b))
  stage.innerHTML =
    '<div class="timeline">' +
    items
      .map((s, i) => {
        const m = s.items ? byItem(s.items[0]) : portrait(s.ids[0])
        const content = s.items
          ? `<button data-chapter="${i}"><h2>${s.title}</h2></button><p>${s.text[0]}</p>`
          : `<small>${eventDate(s)} · ${eventTitle(s)}</small><h2>${s.ids.map((id) => esc(people[id].name)).join(' и ')}</h2><p>${esc(s.place)}</p><small>${eventSource(s)}</small>`
        return `<article class="event"><time>${s.year || '—'}</time><div class="illustration">${m ? photo(m) : '<span class="monogram">' + esc(initials(people[s.ids[0]])) + '</span>'}</div><div>${content}${chips(s.ids)}</div></article>`
      })
      .join('') +
    '</div>'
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
  return events
    .filter(
      (e) =>
        locations[i][3].test(e.place) &&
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
  20 * (68 - (180 / Math.PI) * Math.asinh(Math.tan((lat * Math.PI) / 180))),
]
function mapLayers() {
  return catalog.map.map((d, i) => `<path class="layer${i}" d="${d}"/>`).join('')
}
function places() {
  chromeUI('<div class="glass">' + pill('era', 'clock', eras[state.era]) + '</div>' + zoomBar())
  const labels = [
    ['Москва', 37.62, 55.75],
    ['Минск', 27.57, 53.9],
    ['Казань', 49.1, 55.79],
    ['Рига', 24.1, 56.95],
    ['Пермь', 56.25, 58],
    ['Самара', 50.12, 53.2],
    ['Хельсинки', 24.94, 60.17],
    ['Киев', 30.5, 50.45],
  ]
  const pins = locations
    .map(([title, x, y, re, detail, side], i) => {
      const count = relevant(i).length
      return count
        ? `<button class="pin ${side}" data-place="${i}" title="${title} · ${detail}"><b>${count}</b><span>${title}</span></button>`
        : ''
    })
    .join('')
  stage.innerHTML = `<div class="canvas map"><svg class="sheet" viewBox="-430 -225 860 490" preserveAspectRatio="xMidYMid meet"><g>${mapLayers()}</g>${labels
    .filter(([city]) => !locations.some(([name]) => name === city))
    .map(([s, x, y]) => `<text transform="translate(${project(x, y)})">${s}</text>`)
    .join('')}</svg>${pins}</div>
 <div class="credit">${act('gazetteer', icon('list') + 'Места и точность', '', 'glass pill')}<small>Natural Earth</small></div>${pins ? '' : '<p class="empty">В этот период мест с событиями нет</p>'}`
  setupCanvas($('.map'), false)
}
function repositionPoints() {
  const fit = Math.min(stage.clientWidth / 860, stage.clientHeight / 490) * state.scale
  for (const el of stage.querySelectorAll('.pin')) {
    const [, lon, lat] = locations[el.dataset.place]
    const [x, y] = project(lon, lat)
    el.style.transform = `translate(${x * fit + state.dx}px,${(y - 20) * fit + state.dy}px)`
  }
}
function gazetteer() {
  drawer(
    'География',
    `<h2>Места семьи</h2><p>Числа показывают количество событий. Сельские записи сгруппированы по ближайшему ориентиру или административному центру. Названия из источника сохранены в карточках.</p><h4>${eras[state.era]}</h4>` +
      locations
        .map(([title, x, y, re, detail], i) =>
          relevant(i).length
            ? `<button class="row" data-place="${i}"><span>${title} · ${relevant(i).length}<small>${detail}</small></span>${icon('next')}</button>`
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
    `<h2>${loc[0]}</h2><p>Метка на карте · ${loc[4]}.</p>${relevant(i)
      .map((e) => eventRow(e, true))
      .join('')}`,
  )
}
window.addEventListener('resize', () => {
  if ($('.map')) repositionPoints()
})
