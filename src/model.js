function familyModel(people) {
  function parents(id) {
    return people[id].groups[0]?.pair || [null, null]
  }

  function links(id) {
    const p = people[id],
      results = [],
      seenLinks = new Set()
    function add(other, label, fid) {
      const key = other + label
      if (!other || other === id || seenLinks.has(key)) return
      seenLinks.add(key)
      results.push({ id: other, label, fid })
    }
    for (const g of p.groups) {
      g.pair.forEach((v, i) =>
        add(v, g.adopted ? ['Приёмный отец', 'Приёмная мать'][i] : ['Отец', 'Мать'][i], g.fid),
      )
      for (const v of g.children)
        add(v, people[v].sex === 'F' ? 'Сестра' : people[v].sex === 'M' ? 'Брат' : 'Брат или сестра', g.fid)
    }
    for (const g of p.unions) {
      for (const v of g.pair) add(v, 'В паре', g.fid)
      for (const v of g.children) {
        const child = people[v]
        const adopted = child.groups.find((q) => q.fid === g.fid)?.adopted
        add(
          v,
          adopted ? 'Приёмный ребёнок' : child.sex === 'F' ? 'Дочь' : child.sex === 'M' ? 'Сын' : 'Ребёнок',
          g.fid,
        )
      }
    }
    return results
  }

  function path(from, to) {
    const queue = [from],
      seen = new Map([[from, null]])
    for (const id of queue) {
      if (id === to) {
        const steps = []
        for (let p = seen.get(id); p; p = seen.get(p.prev)) steps.push(p.link)
        return steps.reverse()
      }
      for (const link of links(id))
        if (!seen.has(link.id)) {
          seen.set(link.id, { prev: id, link })
          queue.push(link.id)
        }
    }
    return null
  }

  function ancestors(root, limit = 12) {
    const list = []
    function walk(id, level, slot, line) {
      if (!id || level >= limit || line.includes(id)) return
      list.push({ id, level, slot })
      parents(id).forEach((pid, i) => walk(pid, level + 1, 2 * slot + i, [...line, id]))
    }
    walk(root, 0, 0, [])
    return list
  }
  return { parents, links, path, ancestors }
}
if (typeof module !== 'undefined') module.exports = familyModel
