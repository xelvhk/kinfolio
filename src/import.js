const lookupCity = locate(cities)
let loadSequence = 0
function leave() {
  if (edition.imported && (Object.keys(changes).length || state.adjusted)) {
    pop(
      'Закрыть древо?',
      `<p>Правки и координаты, введённые в этой вкладке, будут потеряны. ${Object.keys(changes).length ? 'Изменения карточек можно скачать отдельно.' : ''}</p>${Object.keys(changes).length ? act('backup', 'Скачать правки', '', 'soft pill') : ''}${act('welcome', 'Закрыть и очистить', '', 'black pill')}`,
    )
  } else welcome()
}
function welcome() {
  rememberDemo()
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
 <div class="mast"><span>Kinfolio</span>${act('demo', 'Посмотреть пример' + icon('next'), '', 'exampleLink')}</div>
 <div class="hero">
 <div class="intro"><h1>Семейное <i>древо</i></h1>
 <p>Веер предков, хроника, карта и книга для печати из одного файла.</p></div>
 <div class="specimen" inert aria-hidden="true"><svg viewBox="${box.join(' ')}">${html}</svg></div>
 <section class="openFile">
 ${act('chooseFile', icon('open') + 'Открыть GEDCOM', '', 'pill start')}
 <p class="privacy">Файл останется на вашем устройстве.</p>
 <div id="status" role="status"></div>
 <details><summary>Как получить GEDCOM?</summary>
 <p>В программе с вашим древом выберите экспорт в GEDCOM (.ged) и кодировку UTF-8. Откройте файл размером до 16 МБ или перетащите его в окно.</p>
 <label>Кодировка <select id="charset"><option value="auto">UTF-8 или UTF-16 с BOM</option><option value="windows-1251">Windows-1251</option><option value="windows-1252">Windows-1252</option></select></label></details>
 </section></div></div>`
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
          ? 'Примерно по названию города'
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
  })
  state.time = 'events'
  state.view = document.body.dataset.view = 'welcome'
  const ids = Object.keys(people).sort((a, b) => people[a].name.localeCompare(people[b].name, 'ru'))
  stage.innerHTML = `<div class="pickRoot">${act('welcome', icon('back') + 'Закрыть файл', '', 'pill glass')}
 <h1>Кто будет в центре древа?</h1>
 ${data.missing ? `<p role="status">Не удалось связать записей — ${data.missing}. Проверьте полноту экспорта.</p>` : ''}
 <label class="input">${icon('search')}<input type="search" autocomplete="off" id="rootQuery" placeholder="Имя, год или номер записи" aria-label="Найти человека"></label>
 <div id="suggested">${personRow(data.root, '', 'start')}</div>
 <div id="roots"></div></div>`
  const list = $('#roots')
  $('#rootQuery').oninput = () => {
    const query = norm($('#rootQuery').value)
    const words = query.split(/\s+/)
    $('#suggested').hidden = !!query
    const filtered = ids.filter((id) => {
      if (!query) return id !== data.root
      const p = people[id],
        str = norm([p.name, p.ref, p.birth, p.death].join(' '))
      return words.every((w) => str.includes(w))
    })
    list.innerHTML = query && !filtered.length ? '<p>Совпадений нет.</p>' : ''
    appendBatch(list, filtered, (id) => personRow(id, '', 'start'))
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
    if (seq === loadSequence && status.isConnected) $('.openFile details').open = true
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
