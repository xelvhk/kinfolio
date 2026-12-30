// Views built exclusively from the open file and in-memory edits.
function familySources(id) {
  const p = people[id]
  const sources = [p.source, ...p.events.map((e) => e.source)].filter(Boolean)
  return (
    `<p>Запись GEDCOM <code>${esc(p.ref)}</code></p>` +
    ([...new Set(sources)].map((s) => `<div class="record">${esc(s)}</div>`).join('') ||
      '<p>Источники не указаны.</p>')
  )
}
function familyIndex() {
  chromeUI()
  const ids = Object.keys(people).sort((a, b) => people[a].name.localeCompare(people[b].name, 'ru'))
  stage.innerHTML = `<div class="index directory"><h1>Семейный архив</h1><label class="input">${icon('search')}<input id="filter" type="search" autocomplete="off" placeholder="Поиск по имени или заметкам" aria-label="Поиск в архиве"></label><div id="entries"></div></div>`
  $('#filter').oninput = () => {
    const q = norm($('#filter').value)
    const rows = ids.filter((id) =>
      norm([people[id].name, people[id].notes, changes[id]?.notes, changes[id]?.bio].join(' ')).includes(q),
    )
    const list = $('#entries')
    list.innerHTML = rows.length ? '' : '<p>Совпадений нет.</p>'
    appendBatch(list, rows, (id) => personRow(id))
  }
  $('#filter').oninput()
}
function appendBatch(container, items, markup) {
  let cursor = 0
  function more() {
    const batch = items.slice(cursor, cursor + 30)
    container.insertAdjacentHTML('beforeend', batch.map(markup).join(''))
    cursor += batch.length
    if (cursor < items.length) {
      const btn = document.createElement('button')
      btn.className = 'pill glass'
      btn.textContent = 'Показать ещё ' + Math.min(items.length - cursor, 30)
      btn.onclick = () => {
        btn.remove()
        more()
      }
      container.append(btn)
    }
  }
  more()
}
function bookGroups() {
  if (state.everyone)
    return [
      [
        'Все записи по алфавиту',
        Object.keys(people).sort((a, b) => people[a].name.localeCompare(people[b].name, 'ru')),
      ],
    ]
  const seen = new Set(),
    sections = []
  for (const { id, level } of graph.ancestors(state.root)) {
    if (seen.has(id)) continue
    seen.add(id)
    if (!sections[level]) sections[level] = ['Поколение ' + (level + 1), []]
    sections[level][1].push(id)
  }
  return sections.filter(Boolean)
}
function biography(id) {
  const p = people[id],
    item = changes[id] || {}
  const facts = [...p.events]
    .sort((a, b) => eventOrder(a) - eventOrder(b))
    .map((e) => {
      const companions = e.ids.filter((other) => other !== id).map((other) => esc(people[other].name))
      return `<div class="fact"><time>${eventDate(e)}</time><div>${[eventTitle(e), ...companions, esc(e.place)].filter(Boolean).join('<br>')}${e.source ? '<small>' + esc(e.source) + '</small>' : ''}</div></div>`
    })
    .join('')
  const parents = p.groups.map((g) => [g.adopted ? 'Приёмные родители' : 'Родители', g.pair.filter(Boolean)])
  const relations = [
    ...parents,
    ['Партнёры', p.unions.flatMap((g) => g.pair.filter((v) => v && v !== id))],
    ['Дети', p.unions.flatMap((g) => g.children)],
  ]
  const links = relations
    .filter(([, ids]) => ids.length)
    .map(
      ([label, ids]) =>
        `<div class="fact"><time>${label}</time><div>${[...new Set(ids)].map((other) => esc(people[other].name)).join(', ')}</div></div>`,
    )
    .join('')
  const texts = [item.bio, ...(state.withNotes ? [p.notes, item.notes] : [])].filter(Boolean)
  return `<section class="bio"><h3>${esc(p.name)}</h3>${links}${facts}
 ${p.source ? '<small>' + esc(p.source) + '</small>' : ''}
 ${texts.map((text) => `<p class="personal">${esc(text)}</p>`).join('')}
 ${!texts.length ? '<div class="writing"><small>Семейные воспоминания</small></div>' : ''}
 <button class="read" data-person="${id}">Открыть карточку ${icon('next')}</button></section>`
}
function familyBook() {
  chromeUI(act('print', icon('print') + 'Печать / PDF', '', 'glass pill'))
  const groups = bookGroups()
  stage.innerHTML = `<div class="book draft">
 <div class="bookOptions">${tabs({ branch: 'Предки', everyone: 'Все люди' }, state.everyone ? 'everyone' : 'branch')}
 <label><input id="withNotes" type="checkbox" ${state.withNotes ? 'checked' : ''}> Добавить личные заметки</label></div>
 <div class="cover"><h1>История нашей семьи</h1>
 ${state.everyone ? '' : `<h2>${esc(people[state.root].name)}</h2>`}
 <div class="signature">Составитель</div><div class="signature">Место и год</div></div>
 ${groups.map(([label, ids]) => `<article><em>${label}</em>${ids.map(biography).join('')}</article>`).join('')}
 </div>`
  $('#withNotes').onchange = (e) => {
    state.withNotes = e.target.checked
    render('book')
  }
}
function setPoint(i) {
  const loc = locations[i]
  pop(
    'Указать точку',
    `<p>${esc(loc[0])}</p><form id="coords" autocomplete="off">
 <label>Город для ориентира<input type="search" id="near"></label><div id="nearby"></div>
 <label>Широта от −90 до 90<input required name="lat" value="${loc[2] ?? ''}"></label>
 <label>Долгота от −180 до 180<input required name="lon" value="${loc[1] ?? ''}"></label>
 <p role="alert"></p><button class="black pill">Показать на карте</button></form>`,
  )
  $('#near').oninput = (e) => {
    const q = norm(e.target.value)
    const matches =
      q.length < 2 ? [] : cities.filter(([aliases]) => aliases.some((a) => norm(a).startsWith(q))).slice(0, 5)
    const list = $('#nearby')
    list.replaceChildren()
    for (const [[name], lon, lat] of matches) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'row'
      button.innerHTML = `<span>${esc(name)}<small>${lat}, ${lon}</small></span>${icon('next')}`
      button.onclick = () => {
        const fields = $('#coords').elements
        fields.lat.value = lat
        fields.lon.value = lon
        $('#near').value = name
        list.replaceChildren()
      }
      list.append(button)
    }
    if (q.length >= 2 && !matches.length) list.textContent = 'Совпадений нет. Введите координаты ниже.'
  }
  $('#coords').onsubmit = (e) => {
    e.preventDefault()
    const form = new FormData(e.target)
    const point = coordinates(form.get('lat'), form.get('lon'))
    if (!point) {
      $('#coords p').textContent = 'Проверьте диапазон и формат координат.'
      return
    }
    ;[loc[1], loc[2]] = point
    loc[4] = 'Указано вручную'
    state.adjusted = true
    render('places')
  }
}
