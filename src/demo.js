'use strict'
function example() {
  // All characters, relationships, letters and illustrations are fictional.
  const edition = {
    root: 'P1',
    depth: 10,
    quick: ['P1', 'P2', 'P3', 'P9'],
    review: ['P18'],
    key: 'kinfolio:demo:v1',
    source: 'Демонстрационная родословная',
    title: 'Kinfolio',
    notice: 'Демо с вымышленными людьми и иллюстрациями. Для экспериментов используйте вымышленные записи.',
  }
  const locations = [
    ['Тверь', 35.91, 56.86, /Тверь/, 'центр города', 'above'],
    ['Рыбинск', 38.84, 58.05, /Рыбинск/, 'центр города', 'above'],
    ['Казань', 49.12, 55.79, /Казань/, 'центр города', 'below'],
    ['Псков', 28.34, 57.82, /Псков/, 'центр города', 'below'],
    ['Калуга', 36.26, 54.51, /Калуга/, 'центр города', 'below'],
    ['Киров', 49.67, 58.6, /Киров/, 'центр города', 'above'],
    ['Смоленск', 32.05, 54.78, /Смоленск/, 'центр города', 'below'],
    ['Пенза', 45.02, 53.19, /Пенза/, 'центр города', 'below'],
  ]
  const leads = { P18: 'Проверить год на обороте открытки. Последняя цифра стёрлась.' }
  const eventSource = (e) => 'Вымышленная запись · ' + e.owner
  const stories = [
    {
      year: 1826,
      branch: 'Медуницыны',
      title: 'Буквы из самшита',
      ids: ['P32'],
      items: ['A1', 'A2'],
      source: 'Альбом мастерской · листы 1 и 2',
      text: [
        'В старой мастерской у окна стояла коробка с вырезанными из самшита буквами. На дне умещался весь алфавит, а для буквы «М» понадобился второй ящик.',
        'Мирон печатал на обёртках свою фамилию и имя. Каждый раз приходилось ждать, пока высохнет первая половина оттиска. Однажды он вырезал сразу дюжину одинаковых букв.',
        'С тех пор две буквы «М» появлялись в углу каждого листа. По ним спустя полтора века удалось собрать рассыпавшийся альбом.',
      ],
    },
    {
      year: 1879,
      branch: 'Медуницыны',
      title: 'Ласточки над рекой',
      ids: ['P8', 'P9'],
      items: ['A3', 'A4'],
      source: 'Альбом мастерской · листы 3 и 4',
      text: [
        'Яков рисовал вывески. Дарья вела тетрадь заказов и в свободных углах зарисовывала птиц. Весной 1879 года ласточки заняли целый разворот.',
        'В мае в мастерскую заглянул хозяин книжной лавки. Он хотел заказать большую медную вывеску, но увидел тетрадь и унёс с собой маленький рисунок.',
        'К осени по всему городу разошлись книжные закладки с двумя ласточками. На одной из них сохранилась крошечная подпись Дарьи.',
      ],
    },
    {
      year: 1911,
      branch: 'Вересковы',
      title: 'Билет в один конец',
      ids: ['P6', 'P7'],
      items: ['A5', 'A6'],
      source: 'Дорожный конверт · два вложения',
      text: [
        'Софья сложила билет вчетверо и спрятала между страницами карманного атласа. Напротив Казани карандашом стояла точка. Рядом другой рукой было приписано «жду».',
        'Илья встретил поезд с корзиной яблок. Уже дома обнаружилось, что чемодан с красками остался в вагоне.',
        'Две недели спустя из Пензы пришла посылка. Крышку чемодана кто-то аккуратно обвязал крепкой синей лентой.',
      ],
    },
    {
      year: 1948,
      branch: 'Медуницыны',
      title: 'Второй этаж',
      ids: ['P2', 'P3'],
      items: ['A7', 'A8'],
      source: 'Записная книжка · лето 1948 года',
      text: [
        'Первую общую квартиру Лев и Вера нашли по звуку. Из открытого окна на втором этаже доносился знакомый стук ручного печатного станка.',
        'Комната оказалась крошечной. Лев обмерил её шагами и начертил план прямо на обороте объявления. Вместо стола на плане был широкий подоконник.',
        'На подоконнике они и разложили старые оттиски. Вера начала записывать имена тех, кому принадлежали рисунки.',
      ],
    },
    {
      year: 1976,
      branch: 'Медуницыны',
      title: 'Альбом возвращается',
      ids: ['P1', 'P3'],
      items: ['A9', 'A10'],
      source: 'Опись семейного собрания · 1976',
      text: [
        'Нина получила от матери плоскую коробку, перевязанную синей лентой. Внутри лежали листы разного размера, от билета до большого плана комнаты.',
        'Всю зиму она подбирала для них бумагу и переписывала мамины пометки. Листы держались на уголках, чтобы их можно было вынуть и прочесть оборот.',
        'Последнюю страницу Нина оставила чистой. В углу она поставила только две буквы «М».',
      ],
    },
  ]
  function vignette(s) {
    return (
      '<figure class="family-plate"><div>' +
      s.ids.map((id) => `<button data-person="${id}">${esc(people[id].name)}</button>`).join('') +
      '</div><figcaption>Персонажи семейной хроники · вымышленная история</figcaption></figure>'
    )
  }
  function makeDemo() {
    const people = {},
      events = [],
      media = [],
      assets = {},
      claims = []
    const men = 'Роман Савва Лев Филипп Яков Глеб Илья Тимофей Платон Лавр Тихон Пётр Мирон'.split(' ')
    const women = 'Марфа Полина Кира Вера Злата Дарья Ульяна Софья Лидия Ася Аглая Ева Инна'.split(' ')
    const stems =
      'Медуницын Вересков Кипреев Горицветов Камышёв Морошкин Черёмухин Шалфеев Кедров Тростников Озёркин Лунников Травников Лютиков Ольхов Ивняков Папоротников Дубровин Липкин Орешкин'.split(
        ' ',
      )
    const fixed = {
      1: 'Нина',
      2: 'Лев',
      3: 'Вера',
      6: 'Илья',
      7: 'Софья',
      8: 'Яков',
      9: 'Дарья',
      32: 'Мирон',
    }
    const years = { 1: 1952, 2: 1923, 3: 1924, 6: 1888, 7: 1891, 8: 1852, 9: 1855, 32: 1799 }
    const hash = (n) => Math.abs(Math.floor(Math.sin(n * 5183 + 71) * 1000000))
    function grow(n, child, childYear, familyIndex) {
      const id = 'P' + n,
        level = Math.floor(Math.log2(n)),
        female = n % 2 === 1
      const index = n === 3 ? 1 : female && n > 1 ? 2 + (hash(n) % 18) : familyIndex
      const given = fixed[n] || (female ? women : men)[hash(n) % 13]
      const name = given + ' ' + stems[index] + (female ? 'а' : '')
      const born = years[n] || childYear - 24 - (hash(n + 21) % 10)
      const died = born + 55 + (hash(n + 55) % 20)
      const p = (people[id] = {
        name,
        given,
        sex: female ? 'F' : 'M',
        birth: String(born),
        death: died <= 2020 ? String(died) : '',
        groups: [],
        unions: child ? [child] : [],
      })
      const add = (type, year, place) =>
        events.push({ owner: id, ids: [id], type, date: String(year), year, place })
      add('BIRT', born, locations[hash(n + 32) % 8][0])
      if (p.death) add('DEAT', died, locations[hash(n + 32) % 8][0])
      if (level < 9) {
        const group = { fid: 'G' + n, pair: [null, null], children: [id] }
        for (let j = 0; j < 2; j++) {
          const parent = 2 * n + j
          if (level < 5 || hash(parent + 1) % 100 < [96, 90, 81, 62][level - 5]) {
            group.pair[j] = grow(parent, group, born, index)
          }
        }
        if (group.pair.some(Boolean)) p.groups.push(group)
      }
      return id
    }
    grow(1, null, 0, 0)
    const svg = (w, h, body) =>
      'data:image/svg+xml,' +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`,
      )
    const labels = [
      'Азбука',
      'Оттиск мастерской',
      'Тетрадь заказов',
      'Две ласточки',
      'Проездной билет',
      'Письмо из Казани',
      'План комнаты',
      'Записная книжка',
      'Опись рисунков',
      'Обложка альбома',
    ]
    const colors = ['#4a635f', '#7c4c38', '#364656', '#634d55', '#606946']
    for (let j = 0; j < labels.length; j++) {
      const story = stories[Math.floor(j / 2)],
        id = 'A' + (j + 1),
        ink = colors[j % 5],
        title = labels[j]
      const width = 640,
        height = [760, 405, 820, 410, 305, 705, 460, 765, 740, 800][j]
      const lines = Array.from(
        { length: Math.max(1, Math.floor((height - 255) / 34)) },
        (_, i) =>
          `<path d="M75 ${205 + i * 34}h${330 + (hash(j * 200 + i) % 160)}" stroke-width="2" opacity=".3"/>`,
      ).join('')
      const art =
        j === 3
          ? '<path fill="currentColor" d="M94 214Q194 161 265 231L356 195L296 242L311 284L265 250L220 267L242 240Z M318 271Q388 228 440 270L533 242L473 285L496 311L441 293L403 302L422 283Z"/>'
          : j === 6
            ? '<path stroke-width="5" d="M140 183H510V380H140ZM320 183V303M320 358V380M140 263H234M413 183V254H510"/>'
            : lines
      assets[id] = svg(
        width,
        height,
        `<rect width="100%" height="100%" fill="${['#f1e7cd', '#e5e9dd', '#ecddbe', '#f5edde'][j % 4]}"/><g color="${ink}" stroke="${ink}" fill="none"><rect x="22" y="22" width="596" height="${height - 44}"/><rect x="28" y="28" width="584" height="${height - 56}"/>${art}<circle cx="520" cy="${height - 90}" r="51" opacity=".68" stroke-width="3"/><circle cx="520" cy="${height - 90}" r="43"/></g><g fill="${ink}" font-family="Georgia,serif" text-anchor="middle"><text x="320" y="80" letter-spacing="6" font-size="18">Л И С Т　${j + 1}</text><text x="320" y="145" font-size="42">${title}</text><text x="520" y="${height - 82}" font-size="24">${story.year}</text><text x="150" y="${height - 62}" font-style="italic" font-size="26">М · М</text></g>`,
      )
      media.push({
        id,
        src: id,
        ids: story.ids,
        title,
        year: story.year,
        note: story.text[j % 2],
        caption: story.source,
      })
    }
    for (const n of [1, 2, 3, 6, 7, 8, 9, 32]) {
      const id = 'M' + n,
        who = 'P' + n,
        p = people[who]
      assets[id] = svg(
        200,
        230,
        `<rect width="200" height="230" fill="#e1d6be"/><ellipse cx="100" cy="115" rx="87" ry="104" fill="#ede6d7"/><g fill="${colors[n % 5]}" transform="${n % 2 ? 'translate(200 0) scale(-1 1)' : ''}"><path d="M42 192C54 160 85 168 85 134Q55 118 62 77C69 23 146 34 145 79L155 100L144 104L140 124Q137 139 117 138L117 156Q154 174 158 192Z"/>${n % 2 ? '<circle cx="60" cy="99" r="26"/>' : ''}</g>`,
      )
      media.push({
        id,
        src: id,
        ids: [who],
        portrait: true,
        title: 'Силуэт · ' + p.given,
        note: 'Условный портрет персонажа, нарисованный для демо.',
      })
    }
    return {
      people,
      events,
      media,
      assets,
      claims,
      stories,
      root: edition.root,
      map: typeof terrain === 'undefined' ? [] : terrain,
    }
  }
  const catalog = makeDemo()
  return { catalog, edition, stories, locations, leads, vignette, eventSource }
}
if (typeof module !== 'undefined') module.exports = example().catalog
