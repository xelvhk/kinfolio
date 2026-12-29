const polar = (r, a) => [r * Math.sin((a * Math.PI) / 180), -r * Math.cos((a * Math.PI) / 180)]
function sector(r, R, a, b) {
  return `M${polar(r, a)} L${polar(R, a)} A${R} ${R} 0 0 1 ${polar(R, b)} L${polar(r, b)} A${r} ${r} 0 0 0 ${polar(r, a)}Z`
}
function line(text, y, size, width, cl = '') {
  const actual = Math.min(size, width / (Math.max(1, text.length) * 0.56))
  return `<text class="${cl}" x="0" y="${y}" font-size="${actual}">${esc(text)}</text>`
}
function tileLabel(id, level, angle, diameter = 46) {
  const p = people[id],
    m = portrait(id)
  const first = p.given.split(' ')[0]
  const sur = p.name.slice(p.given.length).split(' (')[0].replace(/[()]/g, '').trim()
  const years = span(p),
    main = sur || first || 'Имя неизвестно'
  const second = sur ? first : ''
  const pic =
    m && diameter
      ? `<image href="${imageOf(m)}" width="${diameter}" height="${diameter}" x="${-diameter / 2}" y="${-diameter / 2}" preserveAspectRatio="xMidYMid slice" style="clip-path:circle(50% at center) fill-box"/>`
      : ''
  const size = level === 0 ? 22 : level < 3 ? 21 : 19
  let x = 0,
    y = 0,
    photo = ''
  if (pic) {
    if (level < 3) {
      photo = `<g transform="translate(0 ${level === 0 ? -29 : -32})">${pic}</g>`
      y = diameter / 2 + 5
    } else {
      photo = `<g transform="translate(-46 0) rotate(${-angle})">${pic}</g>`
      x = 21
    }
  }
  const width = level < 3 ? 149 : pic ? 88 : 128
  const offset = (second ? 0 : 10) - (years ? 4 : 0)
  const text =
    (second ? line(second, -7 + offset, size, width) : '') +
    line(main, 15 + offset, size, width, 'surname') +
    (years ? line(years, 36 + offset, 14, width, 'years') : '')
  return `<g class="tile-words" transform="rotate(${angle})">${photo}<g transform="translate(${x} ${y - 9})">${text}</g></g>`
}
const palette = ['#e3ceae', '#bad8b9', '#b5cfe3', '#e5bcb9']
function fanTree(list, levels) {
  const radii = [0, 98, 244, 392, 535, 678, 821, 964, 1107, 1250, 1393, 1536, 1679]
  const radius = radii[levels]
  const start = -101,
    arc = 202
  let defs = '',
    html = ''
  const both = ['#d7c6a9', '#d2bdba', ...palette]
  both.forEach((c, i) => {
    defs += `<radialGradient id="t${i}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${radius}"><stop stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".48"/></radialGradient>`
  })
  const known = new Map(list.map((row) => [row.level + ':' + row.slot, row.id]))
  for (let level = levels - 1; level > 0; level--) {
    const count = 2 ** level,
      step = arc / count
    for (let slot = 0; slot < count; slot++) {
      const id = known.get(level + ':' + slot)
      const prev = known.get(level - 1 + ':' + Math.floor(slot / 2))
      if (!id && (!prev || !state.research)) continue
      const a = start + slot * step,
        b = a + step,
        angle = (a + b) / 2
      const color = level === 1 ? slot : 2 + Math.floor((slot * 4) / count)
      const mid = (radii[level] + radii[level + 1]) / 2
      const radial = angle < 0 ? angle + 90 : angle - 90
      const rot = level < 3 ? 0 : radial
      const d = sector(radii[level], radii[level + 1], a, b)
      const label = id ? people[id].name : (slot % 2 ? 'Мать' : 'Отец') + ' · ' + people[prev].name
      const attr = id ? 'data-person="' + id + '"' : 'data-gap="' + prev + '" data-side="' + (slot % 2) + '"'
      let body = id
        ? tileLabel(id, level, rot, level <= 2 ? 49 : level === 3 ? 34 : 0)
        : line('+', 6, 25, 40, 'unknown')
      const thickness = (mid * step * Math.PI) / 180
      if (id) {
        const p = people[id]
        const surname = p.name.slice(p.given.length).split(' (')[0].trim() || p.given.split(' ')[0]
        if (thickness < 55) {
          const size = Math.min(15, thickness * 0.76)
          const label = thickness < 22 ? p.given.slice(0, 1) + '. ' + surname : surname
          body = `<g class="tile-words" transform="rotate(${radial})">${line(label, size * 0.31, size, 126)}</g>`
        }
        if (level <= 3) {
          body += `<g class="summary-label" transform="rotate(${level === 1 ? angle : radial})">${line(surname, 7, level === 1 ? 26 : 21, 124)}</g>`
        }
      }
      if (id && state.research) {
        const status =
          edition.review.includes(id) || own(id).some((m) => m.conflict)
            ? '#b67438'
            : own(id).some((m) => m.region)
              ? '#2a6b60'
              : '#807f78'
        body += `<circle r="5" fill="${status}" stroke="white" transform="translate(${polar(59, angle + step * 0.32)})"/>`
      }
      html += `<g tabindex="0" role="button" aria-label="${esc(label)}" ${attr} data-level="${level}" data-slot="${slot}" class="piece ${id ? '' : 'gap'}"><path d="${d}" fill="url(#t${color})"/><g transform="translate(${polar(mid, angle)})">${body}</g></g>`
    }
  }
  const id = state.root
  html += `<g class="piece hub" tabindex="0" role="button" data-person="${id}" aria-label="${esc(people[id].name)}"><circle r="97"/>${tileLabel(id, 0, 0, 70)}</g>`
  return {
    html: '<defs>' + defs + '</defs>' + html,
    box: [-radius - 10, -radius - 10, 2 * radius + 20, radius + Math.max(110, radius * 0.196) + 24],
  }
}
function classicTree(list, levels) {
  let edges = '',
    nodes = ''
  const width = 2 ** (levels - 1) * 195,
    height = levels * 156
  const pos = (level, slot) => [(width * (slot + 0.5)) / 2 ** level, height - 76 - level * 156]
  for (const { level, slot, id } of list) {
    const [x, y] = pos(level, slot)
    if (level) {
      const [u, v] = pos(level - 1, Math.floor(slot / 2))
      edges += `<path d="M${x},${y}V${y + 78}H${u}V${v}" stroke="#bcb9ad" fill="none" stroke-width="2"/>`
    }
    const shade = level ? palette[Math.floor((slot * 4) / 2 ** level)] : '#fff'
    nodes += `<g transform="translate(${x} ${y})" class="piece" role="button" tabindex="0" data-person="${id}" aria-label="${esc(people[id].name)}"><rect x="-92" y="-62" width="184" height="124" rx="12" fill="${shade}"/>${tileLabel(id, 1, 0, 44)}</g>`
  }
  return { html: edges + nodes, box: [0, 0, width, height] }
}
function tree() {
  const all = graph.ancestors(state.root)
  const depth = Math.max(...all.map((x) => x.level)) + 1
  const levels = Math.min(state.depth, depth)
  const list = all.filter((n) => n.level < levels)
  const fan = state.layout === 'fan'
  chromeUI(
    `<div class="glass">${pill('depth', 'layers', levels + ' ' + (levels === 1 ? 'поколение' : levels < 5 ? 'поколения' : 'поколений'))}</div><div class="glass">${pill('layout', fan ? 'fan' : 'tree', fan ? 'Веер' : 'Схема')}</div>` +
      zoomBar(),
  )
  const { html, box } = fan ? fanTree(list, levels) : classicTree(list, levels)
  stage.innerHTML =
    `<div class="canvas tree"><svg id="fan" class="sheet" viewBox="${box.join(' ')}" aria-label="Предки · ${esc(people[state.root].name)}">${html}</svg></div>` +
    (state.root === edition.root ? '' : act('home', icon('back') + 'К исходному древу', '', 'home glass'))
  if (levels <= 2) $('#fan').classList.add('few')
  if (state.research && fan)
    stage.insertAdjacentHTML(
      'beforeend',
      act(
        'research',
        '<i></i>Свидетельство <i></i>Проверить <i></i>Древо ' + icon('close'),
        'Скрыть пометки',
        'legend glass',
      ),
    )
  state.maxDepth = depth
  setupCanvas($('.canvas'), false)
  treeInteractions()
}
function setupCanvas(container, doc) {
  const obj = doc ? docZoom : state
  const sheet = container.querySelector('.sheet')
  let dragged = false,
    start = null,
    dist = 0
  const fingers = new Map()
  const percent = doc ? $('#viewer .percent') : $('footer .percent')
  function apply() {
    sheet.style.transform = `translate(${obj.dx}px,${obj.dy}px) scale(${obj.scale})`
    if (container.classList.contains('tree')) {
      container.classList.toggle('zoomed', obj.scale > 1.05 || !!obj.dx || !!obj.dy)
      const unit = sheet.getScreenCTM()?.a || 1
      const detail = unit < 0.49 ? 0 : unit < 0.82 ? 1 : unit < 1.38 ? 2 : unit < 2 ? 3 : 4
      if (sheet.dataset.detail !== String(detail)) sheet.dataset.detail = detail
    }
    if (percent) percent.textContent = Math.round(obj.scale * 100) + '%'
    if (container.classList.contains('map')) repositionPoints()
  }
  obj.zoom = (factor, x = 0, y = 0) => {
    if (!factor) {
      Object.assign(obj, { dx: 0, dy: 0, scale: 1 })
    } else {
      const next = Math.max(0.35, Math.min(14, obj.scale * factor))
      obj.dx = x + ((obj.dx - x) * next) / obj.scale
      obj.dy = y + ((obj.dy - y) * next) / obj.scale
      obj.scale = next
    }
    apply()
  }
  container.onwheel = (e) => {
    e.preventDefault()
    const b = sheet.getBoundingClientRect()
    obj.zoom(
      Math.exp(-Math.sign(e.deltaY) * Math.min(0.23, Math.abs(e.deltaY) * 0.003)),
      e.clientX - b.left - b.width / 2 + obj.dx,
      e.clientY - b.top - b.height / 2 + obj.dy,
    )
  }
  const distance = () => {
    const [a, b] = [...fingers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  container.onpointerdown = (e) => {
    if (e.button !== 0) return
    fingers.set(e.pointerId, e)
    start = e
    dragged = false
    if (fingers.size === 2) dist = distance()
  }
  container.onpointermove = (e) => {
    if (!fingers.has(e.pointerId) || !start) return
    fingers.set(e.pointerId, e)
    if (fingers.size === 2) {
      const d = distance()
      const [a, b] = [...fingers.values()]
      const rect = container.getBoundingClientRect()
      if (dist)
        obj.zoom(d / dist, (a.x + b.x - rect.left - rect.right) / 2, (a.y + b.y - rect.top - rect.bottom) / 2)
      dist = d
      dragged = true
      return
    }
    if (!dragged && Math.hypot(e.x - start.x, e.y - start.y) < 5) return
    container.setPointerCapture(e.pointerId)
    dragged = true
    obj.dx += e.x - start.x
    obj.dy += e.y - start.y
    start = e
    apply()
  }
  container.onpointercancel =
    container.onlostpointercapture =
    container.onpointerup =
      (e) => {
        fingers.delete(e.pointerId)
        start = fingers.values().next().value
      }
  container.addEventListener(
    'click',
    (e) => {
      if (dragged && e.detail) {
        e.stopPropagation()
        dragged = false
      }
    },
    true,
  )
  if (!doc && container.classList.contains('tree')) {
    if (state.resizeObserver) state.resizeObserver.disconnect()
    state.resizeObserver = new ResizeObserver(() => {
      if (container.isConnected) apply()
    })
    state.resizeObserver.observe(container)
  }
  apply()
}

// Keep full names readable at low zoom and keep the selection clear of the drawer.
function treeInteractions() {
  const canvas = $('.tree')
  canvas.insertAdjacentHTML('beforeend', '<div id="tip" hidden></div>')
  const tip = $('#tip')
  let hovered
  function highlight(piece) {
    if (hovered === piece) return
    hovered = piece
    canvas.querySelectorAll('.route').forEach((el) => el.classList.remove('route'))
    if (!piece?.dataset.level) return
    let level = +piece.dataset.level,
      slot = +piece.dataset.slot
    while (level > 1) {
      level--
      slot = Math.floor(slot / 2)
      canvas.querySelector(`[data-level="${level}"][data-slot="${slot}"]`)?.classList.add('route')
    }
  }
  canvas.addEventListener('pointermove', (e) => {
    const piece = e.target.closest('.piece')
    tip.hidden = !piece || e.buttons || e.pointerType === 'touch'
    highlight(tip.hidden ? null : piece)
    if (tip.hidden) return
    tip.textContent = [
      piece.getAttribute('aria-label'),
      piece.dataset.person && span(people[piece.dataset.person]),
    ]
      .filter(Boolean)
      .join(' · ')
    tip.style.left =
      Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX - tip.offsetWidth / 2)) + 'px'
    tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 14) + 'px'
  })
  canvas.onpointerleave = () => {
    highlight(null)
    tip.hidden = true
  }
  canvas.addEventListener('pointerdown', () => {
    tip.hidden = true
    highlight(null)
  })
  const prompt = document.createElement('div')
  prompt.className = 'mobile-tree'
  prompt.innerHTML = `<button data-person="${state.root}">${avatar(state.root)}<span>${esc(people[state.root].name)}<small>Открыть карточку</small></span>${icon('next')}</button>`
  stage.append(prompt)
}
function focusPiece(id) {
  const canvas = $('.tree')
  if (!canvas) return
  const prev = canvas.querySelector('.selected')
  if (prev) prev.classList.remove('selected')
  canvas.style.translate = ''
  const piece = canvas.querySelector('[data-person="' + id + '"]')
  if (!piece) return
  piece.classList.add('selected')
  if (innerWidth <= 650) return
  const b = piece.getBoundingClientRect()
  const shift = parseFloat(getComputedStyle(canvas).translate) || 0
  const x = b.left + b.width / 2 - shift
  const free = innerWidth - panel.offsetWidth - 14
  const y = b.top + b.height / 2
  const dx = x < 60 || x > free - 60 ? free * 0.5 - x : 0
  const dy = y < 100 || y > innerHeight - 100 ? innerHeight * 0.5 - y : 0
  canvas.style.translate = dx + 'px ' + dy + 'px'
}
panel.addEventListener('close', () => {
  if (!panel.open) focusPiece(null)
})
