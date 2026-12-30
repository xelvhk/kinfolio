'use strict'
// Read a bounded subset of GEDCOM. Cross-references are opaque, never DOM identifiers.
const eventLabels = {
  BIRT: 'Рождение',
  DEAT: 'Смерть',
  MARR: 'Брак',
  DIV: 'Расторжение брака',
  ADOP: 'Усыновление / удочерение',
  BURI: 'Захоронение',
  CREM: 'Кремация',
  RESI: 'Проживание',
  OCCU: 'Занятие',
  EDUC: 'Образование',
  GRAD: 'Выпуск',
  EMIG: 'Эмиграция',
  IMMI: 'Иммиграция',
  CENS: 'Перепись',
  BAPM: 'Крещение',
  CHR: 'Крещение',
  ENGA: 'Помолвка',
  EVEN: 'Событие',
  FACT: 'Факт',
  RETI: 'Выход на пенсию',
  NATU: 'Натурализация',
  CONF: 'Конфирмация',
  MARC: 'Брачный договор',
}
function decodeGedcom(bytes, encoding = 'auto') {
  if (encoding === 'auto') {
    encoding =
      bytes[0] === 255 && bytes[1] === 254
        ? 'utf-16le'
        : bytes[0] === 254 && bytes[1] === 255
          ? 'utf-16be'
          : 'utf-8'
  }
  try {
    return new TextDecoder(encoding, { fatal: true }).decode(bytes)
  } catch {
    throw new Error(
      'Не удалось прочитать текст. Выберите кодировку вручную или экспортируйте GEDCOM в UTF-8.',
    )
  }
}
function locate(rows) {
  const key = (s) => s.trim().toLowerCase().replaceAll('ё', 'е')
  const index = new Map()
  for (const [aliases, x, y] of rows) {
    for (const name of new Set(aliases.map(key))) index.set(name, index.has(name) ? undefined : [x, y])
  }
  return (place) => index.get(key(place.split(',')[0]).replace(/^(?:г\.|город )\s*/, ''))
}
function coordinates(latitude, longitude) {
  function number(raw, limit, letters) {
    const match = raw
      .trim()
      .toUpperCase()
      .replace(',', '.')
      .match(/^([NSEW])?\s*([+-]?\d+(?:\.\d+)?)$/)
    if (!match) return null
    const [, prefix, value] = match
    if (prefix && (!letters.includes(prefix) || value.startsWith('-'))) return null
    return Math.abs(+value) <= limit ? +value * (prefix === letters[1] ? -1 : 1) : null
  }
  const x = number(longitude, 180, 'EW'),
    y = number(latitude, 90, 'NS')
  return x === null || y === null ? null : [x, y]
}
function parseGedcom(text) {
  const records = [],
    stack = [],
    refs = new Map()
  const large = () => {
    throw new Error('Слишком много записей. Экспортируйте одну ветвь семьи.')
  }
  if (text.length > 16 * 1024 * 1024) large()
  let count = 0
  for (const line of text.replace(/^\uFEFF/, '').split(/\r\n?|\n/)) {
    if (!line.trim()) continue
    if (++count > 300000 || line.length > 65536) large()
    const m = /^(\d{1,2})\s+(?:(@[^@\s]+@)\s+)?([A-Za-z0-9_]+)(?:\s(.*))?$/u.exec(line.trimEnd())
    if (!m || +m[1] > stack.length)
      throw new Error('Проверьте структуру GEDCOM около записи ' + count + '. Нужен текстовый файл .ged.')
    const [, level, ref, tag, value = ''] = m
    const node = { tag: tag.toUpperCase(), ref, value, children: [] }
    stack.length = +level
    if (+level) stack.at(-1).children.push(node)
    else {
      records.push(node)
      if (ref) {
        if (refs.has(ref)) throw new Error('В GEDCOM повторяется идентификатор записи. Проверьте экспорт.')
        refs.set(ref, node)
      }
    }
    stack.push(node)
  }
  const many = (node, tag) => node?.children.filter((c) => c.tag === tag) || []
  const one = (node, tag) => node?.children.find((c) => c.tag === tag)
  const read = (node) =>
    node
      ? [
          node.value,
          ...node.children
            .filter((c) => ['CONT', 'CONC'].includes(c.tag))
            .map((c) => (c.tag === 'CONT' ? '\n' : '') + c.value),
        ]
          .join('')
          .replaceAll('@@', '@')
          .trim()
      : ''
  const field = (node, tag) => read(one(node, tag))
  const people = {},
    families = [],
    events = [],
    ids = new Map(),
    groups = new Map()
  let missing = 0,
    volume = 0
  // Limit expansion when many records point at the same long note.
  const cache = new WeakMap()
  function reference(node) {
    if (!node) return ''
    if (!cache.has(node)) cache.set(node, read(node))
    const result = cache.get(node)
    volume += result.length
    if (volume > 24000000) large()
    return result
  }
  function source(node) {
    return many(node, 'SOUR')
      .map((s) =>
        [reference(one(refs.get(s.value), 'TITL')) || read(s), field(s, 'PAGE')].filter(Boolean).join(' · '),
      )
      .join(', ')
  }
  function notes(node) {
    return node.children
      .filter((n) => ['NOTE', 'SNOTE'].includes(n.tag))
      .map((n) => reference(refs.get(n.value) || n))
      .join('\n')
  }
  for (const node of records) {
    if (node.tag === 'INDI') {
      if (ids.size >= 20000) large()
      if (node.ref?.length > 256) large()
      const id = 'p' + (ids.size + 1)
      ids.set(node.ref || id, id)
      const entry = one(node, 'NAME'),
        full = read(entry)
      const name =
        full.replaceAll('/', ' ').replace(/\s+/g, ' ').trim() ||
        [field(entry, 'GIVN'), field(entry, 'SURN')].filter(Boolean).join(' ') ||
        'Имя неизвестно'
      if (name.length > 512 || field(entry, 'GIVN').length > 512) large()
      const given = full.includes('/')
        ? full.split('/')[0].trim()
        : field(entry, 'GIVN') || name.split(' ')[0]
      const person = (people[id] = {
        id,
        ref: node.ref || id,
        name,
        given,
        sex: field(node, 'SEX'),
        birth: '',
        death: '',
        groups: [],
        unions: [],
        notes: notes(node),
        source: source(node),
        events: [],
      })
      volume += person.source.length
      if (volume > 24000000) large()
    } else if (node.tag === 'FAM') {
      const group = {
        fid: 'g' + (families.length + 1),
        ref: node.ref,
        pair: [null, null],
        children: [],
        node,
        childrenSet: new Set(),
      }
      families.push(group)
      if (node.ref) groups.set(node.ref, group)
    }
  }
  const keys = Object.keys(people)
  if (!keys.length) throw new Error('В файле нет записей о людях (INDI). Выберите GEDCOM с родословной.')
  function addEvents(node, participants) {
    if (!participants.length) return
    for (const item of node.children) {
      if (!Object.hasOwn(eventLabels, item.tag)) continue
      const type = item.tag,
        date = field(item, 'DATE') || field(one(item, 'DATE'), 'PHRASE')
      const placeNode = one(item, 'PLAC'),
        map = one(placeNode, 'MAP') || one(item, 'MAP')
      const point = coordinates(field(map, 'LATI'), field(map, 'LONG'))
      const place = read(placeNode) || (point ? point.slice().reverse().join(', ') : '')
      const raw = read(item)
      const value = [field(item, 'TYPE'), raw === 'Y' ? '' : raw].filter(Boolean).join(' · ')
      const event = {
        ids: participants,
        owner: node.ref || '',
        type,
        date,
        year: Number(date.match(/\b\d{3,4}\b/)?.[0]) || 0,
        place,
        point,
        value,
        source: source(item),
      }
      volume += event.source.length
      if (volume > 24000000 || events.length >= 60000) large()
      events.push(event)
      for (const id of participants) {
        const p = people[id]
        p.events.push(event)
        if (type === 'BIRT' && !p.birth) p.birth = date
        if (type === 'DEAT' && !p.death) p.death = date
      }
    }
  }
  for (const group of families) {
    group.pair = ['HUSB', 'WIFE'].map((tag) => {
      const ref = field(group.node, tag)
      if (ref && !ids.has(ref)) missing++
      return ids.get(ref) || null
    })
    for (const c of many(group.node, 'CHIL')) {
      if (ids.has(c.value)) group.childrenSet.add(ids.get(c.value))
      else missing++
    }
  }
  const childLinks = new Map()
  let index = 0
  for (const node of records) {
    if (node.tag !== 'INDI') continue
    const id = keys[index++]
    addEvents(node, [id])
    const links = new Map()
    childLinks.set(id, links)
    for (const item of node.children) {
      if (!['FAMC', 'FAMS'].includes(item.tag)) continue
      const group = groups.get(item.value)
      if (!group) {
        missing++
        continue
      }
      if (item.tag === 'FAMC') {
        links.set(group, field(item, 'PEDI').toLowerCase())
        group.childrenSet.add(id)
      } else if (!group.pair.includes(id)) {
        let slot = people[id].sex === 'F' ? 1 : 0
        if (group.pair[slot]) slot = 1 - slot
        if (!group.pair[slot]) group.pair[slot] = id
        else missing++
      }
    }
  }
  for (const group of families) {
    if (group.childrenSet.size > 500) large()
    group.children = [...group.childrenSet]
    const pair = [...new Set(group.pair.filter(Boolean))]
    addEvents(group.node, pair)
    delete group.node
    delete group.childrenSet
    for (const id of pair) people[id].unions.push(group)
    for (const id of group.children) {
      const links = childLinks.get(id)
      if (!links.has(group)) links.set(group, '')
    }
  }
  for (const [id, links] of childLinks) {
    for (const [group, pedi] of links) people[id].groups.push({ ...group, adopted: pedi === 'adopted', pedi })
  }
  // Prefer the broadest known branch. The user can choose any starting person.
  let scores = keys.map(() => 1)
  const positions = new Map(keys.map((id, i) => [id, i]))
  for (let depth = 1; depth < 12; depth++) {
    scores = keys.map(
      (id) => 1 + (people[id].groups[0]?.pair.reduce((n, p) => n + (scores[positions.get(p)] || 0), 0) || 0),
    )
  }
  const root = keys[scores.indexOf(Math.max(...scores))]
  return {
    people,
    events,
    root,
    missing,
    familyRefs: new Map(families.map((g) => [g.fid, g.ref])),
    media: [],
    assets: {},
    claims: [],
  }
}
if (typeof module !== 'undefined') module.exports = { parseGedcom, decodeGedcom, locate, coordinates }
