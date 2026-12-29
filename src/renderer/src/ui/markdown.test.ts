import { expect, test } from 'vitest'
import { plain } from '../../../shared/plain'
import { markdown } from './markdown'
import { labelOf, paint } from './paint'

const html = (text: string, open = false) => markdown(text, open).join('')

test('styles inside a sentence', () => {
  expect(html('**bold** *thin* _thin_ ~~gone~~ `a*b*`')).toBe('<p><strong>bold</strong> <i>thin</i> <i>thin</i> <s>gone</s> <code>a*b*</code></p>')
  expect(html('***both*** **a *b* c**')).toBe('<p><strong><i>both</i></strong> <strong>a <i>b</i> c</strong></p>')
  expect(html('``a`b``')).toBe('<p><code>a`b</code></p>')
})

test('what only looks like a mark stays as it is', () => {
  for (const text of ['2*3*4', 'my_long_file.txt', '5 * 3 * 2', 'a ** b', '~5 and ~6', 'C:\\Users\\me', '#hashtag', 'arr[0] and [x]', '**open', '`open', 'a | b', '3) x'.slice(1)]) expect(html(text), text).toBe(`<p>${text}</p>`)
  expect(html('\\*not thin\\*')).toBe('<p>*not thin*</p>')
})

test('headings, lines and quotes', () => {
  expect(html('# One\n### Two ##\ntext\n***\n> a\n> - b')).toBe('<h4>One</h4><h5>Two</h5><p>text</p><hr><blockquote><p>a</p><ul><li><p>b</p></li></ul></blockquote>')
  expect(html('one\ntwo\n\nthree')).toBe('<p>one\ntwo</p><p>three</p>')
})

test('lists, also inside lists', () => {
  expect(html('- a\n  - b\n    - c\n- d')).toBe('<ul><li><p>a</p><ul><li><p>b</p><ul><li><p>c</p></li></ul></li></ul></li><li><p>d</p></li></ul>')
  expect(html('1. a\n\n2. b\n   more\n\n   ```\n   x\n\n   y\n   ```\n3. c')).toContain('</code></pre></div></li><li><p>c</p></li></ol>')
  expect(html('3. c\n4. d')).toBe('<ol start="3"><li><p>c</p></li><li><p>d</p></li></ol>')
  expect(html('Buy:\n- a\n1. b')).toBe('<p>Buy:</p><ul><li><p>a</p></li></ul><ol><li><p>b</p></li></ol>')
  expect(html('- [x] a\n- [ ] b')).toBe('<ul><li class="todo"><span class="box" role="img" aria-label="Done">✓</span><div><p>a</p></div></li><li class="todo"><span class="box" role="img" aria-label="To do"></span><div><p>b</p></div></li></ul>')
})

test('tables', () => {
  expect(html('| A | B |\n|:-:|--:|\n| `x|y` | a \\| b |\n| 1 |\nend')).toBe('<div class="sheet" tabindex="0"><table><thead><tr><th class="mid">A</th><th class="end">B</th></tr></thead><tbody><tr><td class="mid"><code>x|y</code></td><td class="end">a | b</td></tr><tr><td class="mid">1</td></tr></tbody></table></div><p>end</p>')
  expect(html('a | b\n- | -\n1 | 2')).toContain('<td>2</td>')
})

test('code keeps its text, whatever stands in it', () => {
  const code = 'const a = "<b>" // **x**\n\n  if (a) {}'
  const made = html(`\`\`\`ts\n${code}\n\`\`\`\nafter`)
  expect(made).toContain('<span>TypeScript</span>')
  expect(made).toMatch(/<\/div><p>after<\/p>$/)
  const inner = /<code>([^]*)<\/code>/.exec(made)![1].replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
  expect(inner).toBe(code)
  expect(html('```\nnever closed')).toContain('never closed')
})

test('every language gives back the same text', () => {
  const code = 'a = 1 # x\n"open\n\'it\'s <b> && `c` -- z\n/* open <!-- "q" .a { color: #fff } @@ + - select FROM x'
  for (const name of ['js', 'rust', 'py', 'bash', 'sql', 'html', 'css', 'diff', 'text', '???']) expect(paint(code, name).replace(/<[^>]*>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))), name).toBe(code)
  expect(paint('return 1', 'js')).toBe('<span data-hue="word">return</span> <span data-hue="number">1</span>')
  expect([labelOf('PY'), labelOf(''), labelOf('zig')]).toEqual(['Python', 'Code', 'zig'])
})

test('only pages on the internet become links', () => {
  expect(html('[a **b**](https://x.y/z_(q)) and (https://x.y/a_b).')).toBe('<p><a href="https://x.y/z_(q)" data-link>a <strong>b</strong></a> and (<a href="https://x.y/a_b" data-link>https://x.y/a_b</a>).</p>')
  expect(html('<https://x.y>')).toContain('>https://x.y</a>')
  expect(html('![cat](https://x.y/c.png)')).toBe('<p><a href="https://x.y/c.png" data-link>cat</a></p>')
  expect(html('[notes](notes.md)')).toBe('<p>notes (notes.md)</p>')
  for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'https://a@b.c']) expect(html(`[a](${bad})`), bad).not.toContain('<a')
})

test('nothing in a message can become HTML of the app', () => {
  const nasty = ['<script>x</script>', '<img src=x onerror=alert(1)>', '[a](https://x.y/"onclick="x)', '[<b onclick=x>](https://x.y)', '```"><img src=x>\n<img src=x>\n```', '|<i onclick=x>|b|\n|-|-|\n|"><svg onload=x>|c|', '- <iframe>', '# <style>', '> <a href="javascript:x">y</a>', '`<b onclick=x>`', 'https://x.y/"><img src=x>', '![<img src=x>](x"><b>)', '- [x] <img src=x>', '~~<u>~~ **<u>** _<u>_']
  const tag = /<(?:\/?(?:p|strong|i|s|code|h[456]|blockquote|ul|li|table|thead|tbody|tr|th|td|div)|hr|ol(?: start="\d+")?|\/ol|\/a|\/span|\/button|\/pre|li class="todo"|t[hd] class="(?:mid|end)"|div class="(?:code|lang|sheet)"(?: tabindex="0")?|span(?: class="box" role="img" aria-label="(?:To do|Done)"| data-hue="\w+")?|button type="button" data-copy|pre tabindex="0"|a href="https?:[^"<>]*" data-link)>/g
  for (const one of [...nasty, nasty.join('\n'), nasty.join(' ')]) for (let end = 1; end <= one.length; end++) for (const open of [true, false]) expect(html(one.slice(0, end), open).replace(tag, ''), one.slice(0, end)).not.toMatch(/[<>]/)
})

test('a text that is still being written looks like the finished one', () => {
  expect(html('a **bo', true)).toBe('<p>a <strong>bo</strong></p>')
  expect(html('a **bold*', true)).toBe('<p>a <strong>bold</strong></p>')
  expect(html('a **', true)).toBe('<p>a </p>')
  expect(html('a `co', true)).toBe('<p>a <code>co</code></p>')
  expect(html('see [the pa', true)).toBe('<p>see the pa</p>')
  expect(html('see [the page](https://x', true)).toBe('<p>see the page</p>')
  expect(html('x\n\n| a | b |\n|--', true)).toBe('<p>x</p>')
  expect(html('x\n-', true)).toBe('<p>x</p>')
  expect(html('x\n```py', true)).toBe('<p>x</p>')
  expect(html('```\na\n``', true)).not.toContain('``')
  expect(html('- **a', true)).toBe('<ul><li><p><strong>a</strong></p></li></ul>')
  expect(html('', true)).toBe('')
})

test('long and strange texts are read quickly', () => {
  const long = ['*a ', '**a', '_a', '`', '``a`', '[', '![', '[a](', '[a [b](', '|', '|a', '> ', '- ', '  - a\n', '#', ' ', '~~a', '<', 'https://', 'http://a)', '\\', '| a | b |\n|-|-|\n', '1. a\n\n', '```\n', '"', "'", '/*', '***a** b*', '(', '\n']
  const started = performance.now()
  for (const one of long) for (const open of [true, false]) {
    const before = performance.now()
    html(one.repeat(30_000 / one.length), open)
    html(`# ${one.repeat(30_000 / one.length)}x`, open)
    plain(one.repeat(30_000 / one.length))
    expect(performance.now() - before, JSON.stringify(one)).toBeLessThan(700)
  }
  for (const name of ['js', 'py', 'bash', 'sql', 'html', 'css']) for (const one of long) paint(one.repeat(19_000 / one.length), name)
  expect(performance.now() - started).toBeLessThan(20_000)
}, 30_000)

test('a line of preview has no marks', () => {
  expect(plain('## Plan\n\n**Buy** `seeds` and [roses](https://x.y).\n- one\n- [x] two')).toBe('Plan Buy seeds and roses. one two')
  expect(plain('| A | B |\n|---|---|\n| 1 | 2 |')).toBe('A B 1 2')
  expect(plain('```py\nx = 1\n```')).toBe('x = 1')
  expect(plain('1. first *thin* snake_case_name 2*3*4')).toBe('1. first thin snake_case_name 2*3*4')
  expect(plain('---')).toBe('---')
})
