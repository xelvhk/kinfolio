function familyModel(people) {
  function parents(id) {
    return people[id].groups[0]?.pair || [null, null]
  }

  function links(id) {
    const p = people[id],
      results = []
    function add(other, label, fid) {
      if (other && other !== id && !results.some((r) => r.id === other && r.label === label))
        results.push({ id: other, label, fid })
    }
    for (const g of p.groups) {
      g.pair.forEach((v, i) =>
        add(v, g.adopted ? ['Приёмный отец', 'Приёмная мать'][i] : ['Отец', 'Мать'][i], g.fid),
      )
      for (const v of g.children) add(v, people[v].sex === 'F' ? 'Сестра' : 'Брат', g.fid)
    }
    for (const g of p.unions) {
      for (const v of g.pair) add(v, 'В паре', g.fid)
      for (const v of g.children) {
        const child = people[v]
        const adopted = child.groups.find((q) => q.fid === g.fid)?.adopted
        add(v, adopted ? 'Приёмный ребёнок' : child.sex === 'F' ? 'Дочь' : 'Сын', g.fid)
      }
    }
    return results
  }

  function path(from, to) {
    const queue = [{ id: from, steps: [] }],
      seen = new Set([from])
    for (const { id, steps } of queue) {
      if (id === to) return steps
      for (const link of links(id))
        if (!seen.has(link.id)) {
          seen.add(link.id)
          queue.push({ id: link.id, steps: [...steps, link] })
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
