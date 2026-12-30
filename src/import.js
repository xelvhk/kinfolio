const lookupCity = locate(cities)
let loadSequence = 0
function leave() {
  if (edition.imported && (Object.keys(changes).length || state.adjusted)) {
    pop(
      'Закрыть древо?',
      `<p>Правки и координаты, введённые в этой вкладке, будут потеряны. Изменения карточек можно скачать отдельно.</p>${act('backup', 'Скачать правки', '', 'soft pill')}${act('welcome', 'Закрыть и очистить', '', 'black pill')}`,
    )
  } else welcome()
}
function welcome() {
  loadSequence++
  for (const dialog of [modal, panel, viewer]) {
    dialog.close()
    dialog.replaceChildren()
  }
  $('#ged').value = ''
  $('#toast').textContent = ''
  topBar.replaceChildren()
  bottom.replaceChildren()
  stage.onscroll = null
  stage.removeAttribute('style')
  mount(example(), false)
  document.body.dataset.view = state.view = 'welcome'
  const { html, box } = fanTree(graph.ancestors(state.root, 6), 6)
  stage.innerHTML = `<div class="welcome">
 <div class="mast"><span>Kinfolio</span>${act('demo', 'Посмотреть пример' + icon('next'), '', 'pill glass')}</div>
 <div class="hero"><section>
 <h1>История<br><i>вашей семьи</i></h1>
 <p>Откройте родословную из GEDCOM. Изучите веер предков и карту семейных мест. Соберите хронику и распечатайте заготовку книги.</p>
 ${act('chooseFile', icon('open') + 'Открыть GEDCOM', '', 'pill start')}
 <small class="drop">или перетащите файл .ged сюда</small>
 <small class="localOnly">${icon('lock')} Файл остаётся на вашем устройстве</small>
 <div id="status" role="status"></div>
 <details><summary>Как получить файл GEDCOM?</summary><p>В программе, где вы ведёте древо, выберите экспорт в GEDCOM (.ged) и кодировку UTF-8. Максимальный размер файла — 16 МБ.</p>
 <label>Кодировка <select id="charset"><option value="auto">UTF-8 / UTF-16 с BOM</option><option value="windows-1251">Windows-1251</option><option value="windows-1252">Windows-1252</option></select></label></details>
 </section>
 <div class="specimen" inert aria-hidden="true"><svg viewBox="${box.join(' ')}">${html}</svg></div></div>
 <div class="features">${[
   ['fan', 'Древо', 'Веер предков до 12 поколений'],
   ['clock', 'Хроника', 'События в порядке дат'],
   ['pin', 'География', 'Места семьи на карте'],
   ['book', 'Книга', 'Заготовка для печати и PDF'],
 ]
   .map(([key, title, desc]) => `<div>${icon(key)}<div><h2>${title}</h2><small>${desc}</small></div></div>`)
   .join('')}</div>
 <div class="privacy">${icon('lock')}<span>Файл обрабатывается в этой вкладке. Данные не отправляются на сервер и не сохраняются после перезагрузки.</span></div>
 </div>`
  stage.scrollTop = 0
}
function familyLocations(events) {
  const places = new Map()
  for (const e of events) {
    if (!e.place) continue
    const key = JSON.stringify([e.place, e.point])
    if (!places.has(key)) {
      const point = e.point || lookupCity(e.place)
      const detail = e.point
        ? 'Координаты из GEDCOM'
        : point
          ? 'Примерно · по названию города'
          : 'Нет координат'
      places.set(key, [e.place, point?.[0], point?.[1], [], detail, 'below'])
    }
    places.get(key)[3].push(e)
  }
  return [...places.values()].sort((a, b) => a[0].localeCompare(b[0], 'ru'))
}
function startFamily(data) {
  const places = familyLocations(data.events)
  mount({
    catalog: data,
    edition: {
      root: data.root,
      depth: 12,
      title: 'Kinfolio',
      imported: true,
      review: [],
      quick: [data.root],
      notice: 'Данные доступны только в этой вкладке. При перезагрузке правки исчезнут.',
    },
    locations: places,
    stories: [],
    leads: {},
    eventSource: (e) => e.source || 'GEDCOM · ' + e.owner,
  })
  state.time = 'events'
  state.view = document.body.dataset.view = 'welcome'
  const ids = Object.keys(people).sort((a, b) => people[a].name.localeCompare(people[b].name, 'ru'))
  stage.innerHTML = `<div class="pickRoot">${act('welcome', icon('back') + 'Закрыть файл', '', 'pill glass')}
 <h1>Кого поставить в центр?</h1>
 <p>Людей — ${ids.length} · Событий — ${events.length} · Мест — ${places.length}</p>
 ${data.missing ? `<p>Не удалось связать записей — ${data.missing}. Проверьте полноту экспорта.</p>` : ''}
 <small>Предложена ветвь с наибольшим числом предков. Центр можно сменить в любой карточке.</small>
 <div id="suggested"></div><label class="input">${icon('search')}<input type="search" autocomplete="off" id="rootQuery" placeholder="Найти по имени, году или ID" aria-label="Найти человека"></label>
 <div id="roots"></div></div>`
  const row = (id) => personRow(id, people[id].ref).replace('data-person', 'data-start')
  $('#suggested').innerHTML = row(data.root)
  $('#rootQuery').oninput = () => {
    const q = norm($('#rootQuery').value).split(/\s+/)
    const filtered = ids.filter((id) => {
      const p = people[id],
        str = norm([p.name, p.ref, p.birth, p.death].join(' '))
      return q.every((w) => str.includes(w))
    })
    $('#roots').innerHTML =
      filtered.slice(0, 60).map(row).join('') +
      (filtered.length > 60
        ? '<p>Уточните запрос, чтобы увидеть остальные записи.</p>'
        : filtered.length
          ? ''
          : '<p>Совпадений нет.</p>')
  }
  $('#rootQuery').oninput()
  stage.scrollTop = 0
}
async function loadFamily(file) {
  if (!file || !$('#status')) return
  const seq = ++loadSequence
  const status = $('#status')
  const encoding = $('#charset').value
  try {
    if (file.size > 16 * 1024 * 1024) throw new Error('Файл больше 16 МБ. Экспортируйте отдельную ветвь.')
    status.textContent = 'Читаем файл…'
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (seq !== loadSequence || !status.isConnected) return
    const data = parseGedcom(decodeGedcom(bytes, encoding))
    startFamily(data)
  } catch (error) {
    status.textContent =
      error.constructor === Error ? error.message : 'Не удалось открыть файл. Проверьте экспорт GEDCOM.'
    $('details').open = true
  }
}
$('#ged').onchange = (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  loadFamily(file)
}
document.addEventListener('dragover', (e) => {
  if (!e.dataTransfer.types.includes('Files')) return
  e.preventDefault()
  $('.welcome')?.classList.add('dragging')
})
document.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) $('.welcome')?.classList.remove('dragging')
})
document.addEventListener('drop', (e) => {
  e.preventDefault()
  $('.welcome')?.classList.remove('dragging')
  if ($('#status')) loadFamily(e.dataTransfer.files[0])
  else notify('Сначала закройте текущее древо.')
})
