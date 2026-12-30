const test = require('node:test')
const assert = require('node:assert/strict')
const { parseGedcom, decodeGedcom, locate } = require('../src/gedcom')
const familyModel = require('../src/model')
const input = `0 HEAD
1 CHAR UTF-8
0 @u@ FAM
1 HUSB @a@
1 CHIL @b@
1 MARR
2 DATE ABT 1978
0 @a@ INDI
1 NAME А /А/
1 BIRT
2 PLAC Точка
3 MAP
4 LATI S22.5
4 LONG W31
0 @b@ INDI
1 NAME
2 GIVN Нина
2 SURN Медуницына
1 NOTE @n@
1 FAMC @u@
2 PEDI adopted
1 BIRT
2 DATE 8 FEB 1980
2 PLAC Москва, Россия
2 SOUR @s@
3 PAGE 12
0 @s@ SOUR
1 TITL Опись
0 @n@ NOTE Первая
1 CONT Вто
1 CONC рая
0 TRLR`
test('links, sources, dates, places and shared notes', () => {
  const { people, root, events } = parseGedcom(input.replaceAll('\n', '\r\n'))
  assert.equal(people[root].name, 'Нина Медуницына')
  assert.equal(people[root].notes, 'Первая\nВторая')
  assert.equal(people[root].groups[0].adopted, true)
  assert.equal(familyModel(people).ancestors(root).length, 2)
  assert.equal(events.length, 3)
  assert.equal(events.find((e) => e.type === 'MARR').date, 'ABT 1978')
  assert.equal(events.find((e) => e.year === 1980).source, 'Опись · 12')
  assert.deepEqual(events.find((e) => e.place === 'Точка').point, [-31, -22.5])
})
test('untrusted refs stay out of internal keys, cycles terminate', () => {
  const { people, root } = parseGedcom('0 @__proto__@ INDI\n1 NAME <svg>\n1 FAMS @z@\n1 FAMC @z@\n0 @z@ FAM')
  assert.equal(people[root].name, '<svg>')
  assert.match(root, /^p\d+$/)
  assert.equal(familyModel(people).ancestors(root).length, 1)
})
test('rejects invalid files, duplicate IDs, unsupported encoding', () => {
  for (const data of ['bad', '0 HEAD', '0 @a@ INDI\n0 @a@ INDI', '0 @x@ INDI\n3 NAME test'])
    assert.throws(() => parseGedcom(data))
  assert.equal(decodeGedcom(Buffer.from([0xff, 0xfe, 65, 0])), 'A')
  assert.equal(decodeGedcom(Buffer.from([0xcf, 0xf0]), 'windows-1251'), 'Пр')
  assert.throws(() => decodeGedcom(Buffer.from([0xcf, 0xf0])))
})
test('local place matching is conservative', () => {
  const lookup = locate([
    [['А', 'A'], 30, 10],
    [['Б'], 31, 11],
    [['Б'], 32, 12],
  ])
  assert.deepEqual(lookup('г. А, область'), [30, 10])
  assert.equal(lookup('Б'), undefined)
  assert.equal(lookup('село, А'), undefined)
})
test('FAMS and FAMC works without a child list; keeps order of parent families', () => {
  const data = parseGedcom(
    '0 @c@ INDI\n1 FAMC @g2@\n1 FAMC @g1@\n0 @p@ INDI\n1 FAMS @g2@\n1 SEX F\n0 @g1@ FAM\n0 @g2@ FAM',
  )
  assert.equal(data.people.p1.groups[0].ref, '@g2@')
  assert.deepEqual(familyModel(data.people).parents('p1'), [null, 'p2'])
  assert.equal(data.people.p2.unions[0].children[0], 'p1')
})
test('unresolved refs are counted; coordinates are range checked', () => {
  const data = parseGedcom(
    '0 @c@ INDI\n1 FAMC @missing@\n1 BIRT\n2 PLAC Точка\n3 MAP\n4 LATI N91\n4 LONG W120',
  )
  assert.equal(data.events[0].point, null)
  assert.equal(data.missing, 1)
})
