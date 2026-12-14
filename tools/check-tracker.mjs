// Verify the generated documents and exercise the tracker controls independently
// of a browser. This checks state and links, not visual layout.
import { readFileSync, existsSync } from 'node:fs'
import { runInNewContext, Script } from 'node:vm'
import assert from 'node:assert/strict'

const html = readFileSync('REALISM_PLAN.html', 'utf8')
const md = readFileSync('REALISM_PLAN.md', 'utf8')
const progress = readFileSync('PROGRESS.md', 'utf8')
const script = html.match(/<script>([\s\S]+?)<\/script>/)[1]
new Script(script)
const tracker = JSON.parse(script.match(/const tracker = (.*)/)[1])
const { tasks, phases, passed } = tracker
assert.equal(tasks.length, md.match(/^- \[[ xX]\] \*\*M\d+\.\d+/gm).length)
assert.equal(phases.length, 11)
const counts = Object.fromEntries(
  ['Done', 'In progress', 'Blocked'].map((s) => [s, tasks.filter((t) => t.state === s).length]),
)
assert(progress.includes(counts.Done + ' of ' + tasks.length + ' tasks complete'))
assert(progress.includes(counts['In progress'] + ' in progress'))
assert(progress.includes(passed + ' of 8 visual studies passed'))
const sections = new Map(
  Array.from(html.matchAll(/<section id="([^"]+)">([\s\S]+?)<\/section>/g), (m) => [m[1], m[2]]),
)
for (const phase of phases) {
  const block = sections.get(phase.slug)
  assert(block, phase.slug)
  assert(progress.includes('](#' + phase.slug + ')'))
  const rows = tasks.filter((t) => t.phase === phase.id)
  const rendered = Array.from(
    block.matchAll(/<li class="task-list-item">.+?<strong>(M\d+\.\d+) /g),
    (m) => m[1],
  )
  assert.deepEqual(
    rendered,
    rows.map((t) => t.id),
  )
  for (const task of rows) {
    assert(progress.includes('[' + task.id + ' ' + task.title + ']'))
    if (task.state === 'Done') assert(task.evidence)
    if (task.evidence) assert(existsSync(task.evidence.split('#')[0]), task.evidence)
  }
}
const links = Array.from(html.matchAll(/(?:href|src)="([^"]+)"/g), (m) => m[1])
for (const target of links) {
  if (target.startsWith('https://')) continue
  if (target.startsWith('#')) assert(html.includes('id="' + target.slice(1) + '"'), target)
  else assert(existsSync(target.split('#')[0]), target)
}

// Execute the same filter and task-link code against a small document model.
function make(tag, kind, text) {
  return {
    tag,
    kind,
    text,
    children: [],
    append(...els) {
      this.children.push(...els)
    },
    after() {},
    before() {},
    setAttribute(name, val) {
      this[name] = val
    },
    querySelector: () => make('h2'),
  }
}
const body = make('section')
const targets = []
const one = (q) => {
  if (q === '#phase-tracker') return body
  const block = sections.get(q.slice(1))
  assert(block, q)
  return {
    querySelectorAll: () => {
      const items = Array.from(block.matchAll(/<li class="task-list-item">/g), () => make('li'))
      targets.push(...items)
      return items
    },
  }
}
const code = script.slice(
  script.indexOf('const tracker = '),
  script.indexOf('const index = sections.map'),
)
runInNewContext(code, { make, one, start: make('a') }, { timeout: 2000 })
const [filters, area] = body.children
assert.equal(area.children.length, 11)
const rows = area.children.flatMap((d) => d.children.slice(1))
assert.equal(rows.length, tasks.length)
assert.deepEqual(
  rows.map((row) => row.children[0].href),
  targets.map((li) => '#' + li.id),
)
for (const button of filters.children) {
  button.onclick()
  const count = rows.filter((row) => !row.hidden).length
  const expected =
    button.text === 'All tasks'
      ? tasks.length
      : button.text === 'Remaining'
        ? tasks.length - counts.Done
        : counts[button.text]
  assert.equal(count, expected, button.text)
}
console.log(
  'Verified',
  sections.size,
  'chapters,',
  links.length,
  'links,',
  rows.length,
  'tasks and',
  filters.children.length,
  'filter states.',
  counts,
)
