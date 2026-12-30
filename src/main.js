let changes = {},
  originalNames = {},
  givenNames = {}
function mount(data, restore = true) {
  ;({ catalog, edition, locations, stories, leads, vignette, eventSource } = data)
  ;({ people, events, media, assets, claims } = catalog)
  graph = familyModel(people)
  resetView()
  changes = {}
  if (restore && !edition.imported) {
    try {
      changes = JSON.parse(localStorage.getItem(edition.key) || '{}') || {}
    } catch {}
  }
  originalNames = Object.fromEntries(Object.entries(people).map(([id, p]) => [id, p.name]))
  givenNames = Object.fromEntries(Object.entries(people).map(([id, p]) => [id, p.given]))
  applyChanges()
}
function applyChanges() {
  for (const [id, p] of Object.entries(people)) {
    const item = changes[id]
    if (!item || typeof item.name !== 'string') continue
    p.name = item.name || originalNames[id]
    if (item.name) p.given = p.name.split(' ')[0]
  }
}
const genericLead =
  'Проверить акт о рождении или крещении. Сверить имена родителей, место и дату. При совпадении имён проверить также запись о браке.'
function sources(id) {
  if (edition.imported) return familySources(id)
  const p = people[id],
    facts = claims.filter((c) => c.person_id === id)
  const statuses = {
    plausible_candidate: 'Возможное совпадение',
    unverified: 'Требует проверки',
    probable_match: 'Вероятное совпадение',
    confirmed_year: 'Год подтверждён',
    tentative_match: 'Предварительно',
    confirmed_by_family: 'Со слов семьи',
    probable_reading: 'Возможное прочтение',
    direct_document_reading: 'По документу',
    verified_metadata: 'Проверена привязка файла',
    hypothesis: 'Версия',
    unknown: 'Неизвестно',
    unresolved: 'Требует уточнения',
  }
  const discrepancy = p.originalDeath
    ? `<p>В исходном поле смерти указано «${esc(date(p.originalDeath))}». ${esc(p.correction)}</p>`
    : ''
  return (
    `<h3>Что проверить</h3><p>${leads[id] || genericLead}</p><h3>Основания</h3>
 <div class="record">${edition.source} · @${id}@<small>${esc(originalNames[id])} · запись из семейного древа</small>${discrepancy}</div>` +
    facts
      .map(
        (c) =>
          `<div class="record"><small>${c.claim_id} · ${statuses[c.assessment] || 'Уточнить'}</small>${esc(c.value)}<small>${esc(c.source)}</small>${/[а-яё]/i.test(c.note) ? '<p>' + esc(c.note) + '</p>' : ''}</div>`,
      )
      .join('') +
    strip(id)
  )
}
function strip(id) {
  const list = own(id)
  return list.length
    ? `<h3>Архив <small>${list.length}</small></h3><div class="strip">${list.map(photo).join('')}</div>`
    : ''
}
function familyRef(fid) {
  return catalog.familyRefs?.get(fid) || '@' + fid + '@'
}
function pathTo(id) {
  const links = graph.path(state.root, id)
  return links
    ? personRow(state.root, 'Центр древа') +
        links.map((l) => personRow(l.id, l.label + ' · ' + familyRef(l.fid))).join('')
    : '<p>Путь между записями не найден.</p>'
}
function kinship(id, path) {
  if (id === state.root) return 'Центр древа'
  if (path?.length === 1) return path[0].label
  if (!path?.length || !path.every((step) => ['Отец', 'Мать'].includes(step.label))) return ''
  const female = path.at(-1).label === 'Мать'
  if (path.length > 4) return 'Предок · ' + (path.length + 1) + ' поколение'
  if (path.length === 2) return female ? 'Бабушка' : 'Дедушка'
  return 'Пра' + 'пра'.repeat(path.length - 3) + (female ? 'бабушка' : 'дедушка')
}
function profile(id, tab = 'story') {
  const p = people[id],
    item = changes[id] || {}
  state.person = id
  const relatives = graph.links(id)
  const all = events.filter((e) => e.ids.includes(id)).sort((a, b) => eventOrder(a) - eventOrder(b))
  const story = stories.find((s) => s.ids[0] === id) || stories.find((s) => s.ids.includes(id))
  const path = graph.path(state.root, id)
  const notes = `${p.notes ? `<h3>Из GEDCOM</h3><p class="personal">${esc(p.notes)}</p>` : ''}<p class="personal">${esc(item.notes || 'Здесь можно сохранить семейный рассказ, вопрос к родным или ссылку на архивное дело.')}</p>${act('edit', icon('edit') + 'Изменить заметки', '', 'pill soft')}`
  const family =
    (p.groups[0]?.adopted ? '<p>На веере показана приёмная семья.</p>' : '') +
    (p.groups.length > 1
      ? '<p>Семьи указаны раздельно. Веер строится по первой родительской семье.</p>'
      : '') +
    relatives.map((l) => personRow(l.id, l.label + ' · ' + familyRef(l.fid))).join('')
  const intro = story
    ? `<p>${story.text[0]}</p><button class="read" data-chapter="${stories.indexOf(story)}">${story.title} ${icon('next')}</button>`
    : ''
  const trail = path?.length
    ? act('path', icon('tree') + 'Связь с центром древа' + icon('next'), '', 'trail')
    : ''
  const history =
    trail +
    (item.bio ? '<p class="personal">' + esc(item.bio) + '</p>' : '') +
    intro +
    strip(id) +
    (all.length
      ? '<h3>События жизни</h3>' + all.map((e) => eventRow(e)).join('')
      : '<h3>Близкие</h3>' + family) +
    (leads[id] ? '<h3>Что проверить</h3><p>' + leads[id] + '</p>' : '')
  drawer(
    (p.ref || '@' + id + '@') + ' · ' + (item.name ? 'Локальная правка' : 'Семейное древо'),
    `<div class="profile">${avatar(id)}<div><h2>${esc(p.name)}</h2><small>${esc([kinship(id, path), span(p) || 'Даты неизвестны'].filter(Boolean).join(' · '))}</small></div></div>
 <div class="actions">${act('center', icon('tree') + 'В центр древа', '', 'black pill')}${act('edit', icon('edit') + 'Изменить', '', 'soft pill')}</div>
 ${tabs({ story: 'История', family: 'Семья', sources: 'Источники', notes: 'Заметки' }, tab)}
 ${tab === 'story' ? history : tab === 'family' ? family || '<p>Родственные связи не указаны.</p>' : tab === 'sources' ? sources(id) : notes}`,
  )
  focusPiece(id)
}
function gap(id, side) {
  state.person = id
  drawer(
    'Пробел в древе',
    `<h2>${side ? 'Мать' : 'Отец'} не указан${side ? 'а' : ''}</h2>${personRow(id)}<p>${leads[id] || genericLead}</p>${act('edit', icon('plus') + 'Записать сведения', '', 'black pill')}`,
  )
}
function edit(id) {
  const item = changes[id] || {}
  pop(
    'Запись о человеке',
    `<form id="entry" autocomplete="off"><label>Имя в приложении<input name="personName" maxlength="160" required value="${esc(people[id].name)}"></label>
 <label>Семейная история<textarea name="bio" maxlength="12000">${esc(item.bio)}</textarea></label>
 <label>Личные заметки<textarea name="notes" maxlength="12000">${esc(item.notes)}</textarea></label>
 <small>${edition.imported ? 'Правки доступны только до закрытия древа или перезагрузки страницы.' : 'Правки хранятся в этом браузере для этого файла.'} Исходное древо останется прежним. Копию можно скачать в меню древа.</small><button class="black pill">Сохранить</button></form>`,
  )
  $('#entry').onsubmit = (e) => {
    e.preventDefault()
    const data = new FormData(e.target)
    const name = data.get('personName').trim() || originalNames[id]
    changes[id] = {
      name: name === originalNames[id] ? '' : name,
      bio: data.get('bio').trim(),
      notes: data.get('notes').trim(),
    }
    let saved = edition.imported
    if (!edition.imported)
      try {
        localStorage.setItem(edition.key, JSON.stringify(changes))
        saved = true
      } catch {}
    people[id].given = givenNames[id]
    applyChanges()
    modal.close()
    const scroll = stage.scrollTop
    render(state.view, true)
    stage.scrollTop = scroll
    state.trail = []
    visit('profile', id, changes[id].notes ? 'notes' : 'story')
    if (!saved)
      pop(
        'Правки только в этом окне',
        `<p>Браузер заблокировал сохранение. Скачайте копию перед закрытием окна.</p>${act('backup', 'Скачать записи', '', 'black pill')}`,
      )
  }
}
function backup() {
  const a = document.createElement('a')
  a.download = 'Семейные записи.json'
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          edition.imported
            ? Object.entries(changes).map(([id, item]) => ({ ref: people[id].ref, ...item }))
            : changes,
          null,
          2,
        ),
      ],
      { type: 'application/json' },
    ),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const drawers = { profile, gap, place, gazetteer, path: (id) => drawer('Путь по древу', pathTo(id)) }
function visit(kind, ...args) {
  if (!panel.open) state.trail = []
  state.trail.push([kind, ...args])
  drawers[kind](...args)
}
function menu() {
  pop(
    edition.title,
    `<p>${Object.keys(people).length} человек · ${events.length} событий · мест ${locations.length}</p>
 ${act('leave', edition.imported ? 'Закрыть древо и очистить данные' : 'Открыть свой GEDCOM', '', 'pill')}<small>Выберите человека, затем нажмите «В центр древа».</small>${edition.quick.map((id) => personRow(id)).join('')}
 ${act('search', icon('search') + 'Найти в древе', '', 'row')}${edition.imported ? '' : act('research', icon('target') + 'Источники и пробелы на веере ' + (state.research ? '✓' : ''), '', 'row')}
 ${act('backup', icon('download') + 'Скачать мои записи · JSON', '', 'row')}
 <small>${edition.notice}</small>`,
  )
}
const screens = { tree, archive, time: timeline, places, book }
function render(view, keep = false) {
  panel.close()
  modal.close()
  viewer.close()
  state.resizeObserver?.disconnect()
  stage.onscroll = null
  if (!keep) Object.assign(state, { scale: 1, dx: 0, dy: 0 })
  state.view = view
  document.body.dataset.view = view
  screens[view]()
  stage.scrollTop = 0
}
function choose(title, options, selected, change) {
  pop(
    title,
    options
      .map(
        ([key, label], i) =>
          `<button class="row" data-option="${i}">${label} ${key === selected ? icon('check') : ''}</button>`,
      )
      .join(''),
  )
  modal.querySelectorAll('[data-option]').forEach(
    (el, i) =>
      (el.onclick = () => {
        modal.close()
        change(options[i][0])
      }),
  )
}
function switchRoot(id) {
  state.root = id
  state.depth = 12
  render('tree')
}
function magnify(factor, doc = false) {
  if (doc) return docZoom.zoom(factor)
  if (['tree', 'places'].includes(state.view)) return state.zoom(factor)
  state.scale = factor ? Math.min(1.7, Math.max(0.7, state.scale * factor)) : 1
  resizeItems()
}
viewer.addEventListener('close', () => viewer.classList.remove('immersive'))
const actions = {
  chooseFile: () => $('#ged').click(),
  demo: () => {
    mount(example())
    render('tree')
  },
  leave,
  welcome,
  branch: () => {
    state.everyone = false
    render('book')
  },
  everyone: () => {
    state.everyone = true
    render('book')
  },
  info: () => viewer.classList.toggle('immersive'),
  search,
  menu,
  backup,
  edit: () => edit(state.person),
  new: () =>
    pop(
      'Добавить запись',
      `<p>К чьей карточке добавить историю или заметку?</p><div data-pick>${personRow(state.root)}</div>${act('pick', icon('search') + 'Выбрать другого человека', '', 'row')}`,
    ),
  pick: () => {
    search()
    $('#modal h2').textContent = 'Кому добавить запись?'
    $('#results').dataset.pick = '1'
  },
  back: () => {
    state.trail.pop()
    const prev = state.trail.at(-1)
    if (!prev) return panel.close()
    const [kind, ...args] = prev
    drawers[kind](...args)
  },
  path: () => visit('path', state.person),
  center: () => switchRoot(state.person),
  home: () => switchRoot(edition.root),
  research: () => {
    state.research = !state.research
    state.layout = 'fan'
    render('tree')
  },
  depth: () =>
    choose(
      'Поколения',
      Array.from({ length: state.maxDepth }, (_, i) => [i + 1, String(i + 1)]),
      Math.min(state.maxDepth, state.depth),
      (n) => {
        state.depth = n
        render('tree')
      },
    ),
  layout: () =>
    choose(
      'Вид древа',
      [
        ['fan', 'Веер'],
        ['classic', 'Схема'],
      ],
      state.layout,
      (k) => {
        state.layout = k
        render('tree')
      },
    ),
  era: () =>
    choose(
      'Период',
      eras.map((e, i) => [i, e]),
      state.era,
      (i) => {
        state.era = i
        render('places', true)
      },
    ),
  gazetteer: () => visit('gazetteer'),
  print: () => window.print(),
  plus: () => magnify(1.22),
  minus: () => magnify(1 / 1.22),
  reset: () => magnify(0),
  docplus: () => magnify(1.3, true),
  docminus: () => magnify(1 / 1.3, true),
  docreset: () => magnify(0, true),
  prev: () => openMedia(media[(state.media + media.length - 1) % media.length].id),
  next: () => openMedia(media[(state.media + 1) % media.length].id),
  full: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      notify('Полноэкранный режим недоступен в этом браузере')
    }
  },
}
document.addEventListener('fullscreenchange', () => {
  if ($('.full')) $('.full').innerHTML = icon(document.fullscreenElement ? 'fit' : 'focus')
})
document.addEventListener('click', (e) => {
  const el = e.target.closest('button,[data-person],[data-gap]')
  if (!el) return
  const d = el.dataset,
    a = d.act
  if (a === 'close') return el.closest('dialog').close()
  if (d.start) {
    edition.quick = [d.start]
    edition.root = d.start
    state.root = d.start
    return render('tree')
  }
  if (d.person) {
    const pick = el.closest('[data-pick]')
    modal.close()
    viewer.close()
    if (pick) return edit(d.person)
    return visit('profile', d.person)
  }
  if (d.gap) return visit('gap', d.gap, +d.side)
  if (d.view) return render(d.view)
  if (d.media) return openMedia(d.media)
  if (d.coord) return setPoint(+d.coord)
  if (d.place) return visit('place', +d.place)
  if (d.chapter) {
    if (state.view !== 'book' || panel.open || viewer.open) render('book')
    $('#ch' + d.chapter).scrollIntoView()
    return
  }
  if (['family', 'sources', 'story', 'notes'].includes(a)) {
    state.trail[state.trail.length - 1] = ['profile', state.person, a]
    return profile(state.person, a)
  }
  if (['all', 'index'].includes(a)) {
    state.archive = a
    return render('archive')
  }
  if (['stories', 'events'].includes(a)) {
    state.time = a
    return render('time')
  }
  actions[a]?.()
})
for (const el of [panel, modal]) {
  el.addEventListener('click', (e) => {
    if (e.target !== el) return
    const b = el.getBoundingClientRect()
    if (e.x < b.left || e.x > b.right || e.y < b.top || e.y > b.bottom) el.close()
  })
}
document.addEventListener('keydown', (e) => {
  if (state.view === 'welcome') return
  if (viewer.open) {
    if (e.key === 'ArrowRight') actions.next()
    if (e.key === 'ArrowLeft') actions.prev()
    return
  }
  if (modal.open) return
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    search()
  }
  if (['Enter', ' '].includes(e.key) && e.target.closest('.piece')) {
    e.preventDefault()
    e.target.closest('.piece').dispatchEvent(new MouseEvent('click', { bubbles: true }))
  }
})
welcome()
