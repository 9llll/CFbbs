// 轻量安全的 Markdown 渲染器
// 原则：先转义所有 HTML，再解析受支持的 Markdown 子集，绝不透传原始 HTML。

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function isSafeUrl(url) {
  return /^(https?:\/\/|\/(?!\/))/i.test(url)
}

function inline(raw) {
  if (!raw) return ''
  const codes = []
  // 行内代码先抽出，避免被后续规则误伤
  let s = String(raw).replace(/`([^`\n]+)`/g, (_, c) => {
    codes.push(c)
    return `\u0001${codes.length - 1}\u0001`
  })

  s = escapeHtml(s)

  // 图片
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, url) => {
    if (!isSafeUrl(url)) return m
    return `<img class="md-img" src="${escapeHtml(url)}" alt="${alt}" loading="lazy" referrerpolicy="no-referrer">`
  })
  // 链接
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
    if (!isSafeUrl(url)) return m
    return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener nofollow ugc">${label}</a>`
  })
  // 裸链接自动识别（避免出现在属性里）
  s = s.replace(/(^|[\s(（])(https?:\/\/[^\s<)）]+)/g, (m, pre, url) => {
    let tail = ''
    const mm = url.match(/[.,;:!?，。；：！？、）)]+$/)
    if (mm) {
      tail = mm[0]
      url = url.slice(0, -tail.length)
    }
    return `${pre}<a href="${url}" target="_blank" rel="noopener nofollow ugc">${url}</a>${tail}`
  })

  // 强调
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
  s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
  s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
  s = s.replace(/(^|[^_\w])_([^_\n]+)_(?![\w_])/g, '$1<em>$2</em>')

  // @提及
  s = s.replace(/(^|[\s(（])@([A-Za-z0-9_\u4e00-\u9fa5]{2,16})/g, (m, pre, name) => `${pre}<a class="mention" href="/u/${encodeURIComponent(name)}" data-link>@${name}</a>`)

  // 还原行内代码
  s = s.replace(/\u0001(\d+)\u0001/g, (_, i) => `<code>${escapeHtml(codes[Number(i)] || '')}</code>`)

  return s.replace(/\n/g, '<br>')
}

function splitRow(line) {
  let s = line.trim()
  if (s.startsWith('|')) s = s.slice(1)
  if (s.endsWith('|')) s = s.slice(0, -1)
  return s.split('|').map((c) => c.trim())
}

function isTableSeparator(line) {
  return /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line)
}

function isListItem(line) {
  return /^\s{0,3}([-*+]|\d+\.)\s+/.test(line)
}

// 未解锁的“回复可见”占位卡（服务端会把隐藏块替换为该标记）
const HIDE_LOCK_SVG =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>'
const HIDE_OPEN_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>'

export function renderMarkdown(src) {
  let text = String(src ?? '').replace(/\r\n?/g, '\n')

  // 回复可见内容块：[hide]...[/hide]（支持 [hide=0] 之类带参数的写法）
  const hideBlocks = []
  text = text.replace(/\[hide(?:=[^\]]*)?\]([\s\S]*?)\[\/hide\]/gi, (_, inner) => {
    const idx = hideBlocks.length
    hideBlocks.push(String(inner).trim())
    return `\n\n\u0000HIDE${idx}\u0000\n\n`
  })

  const codeBlocks = []

  // 围栏代码块（要求独占一行的开始与结束，避免误伤行内内容）
  text = text.replace(/(^|\n)```([\w+#.-]*)[ \t]*\n([\s\S]*?)```(?=\n|$)/g, (_, lead, lang, code) => {
    const idx = codeBlocks.length
    const language = (lang || 'text').slice(0, 16)
    codeBlocks.push(
      `<div class="md-code"><div class="md-code-head"><span>${escapeHtml(language)}</span><button type="button" class="md-copy" data-action="copy-code">复制</button></div><pre><code>${escapeHtml(code.replace(/\n$/, ''))}</code></pre></div>`
    )
    return `${lead}\u0000CODE${idx}\u0000`
  })

  const lines = text.split('\n')
  const out = []
  let para = []
  let list = null // { type: 'ul' | 'ol', items: [] }
  let quote = []
  let quoteDepth = 0

  const flushPara = () => {
    if (para.length) {
      out.push(`<p>${inline(para.join('\n'))}</p>`)
      para = []
    }
  }
  const flushList = () => {
    if (list && list.items.length) {
      const tag = list.type === 'ol' ? 'ol' : 'ul'
      out.push(`<${tag}>${list.items.map((it) => `<li>${inline(it)}</li>`).join('')}</${tag}>`)
    }
    list = null
  }
  const flushQuote = () => {
    if (quote.length) {
      out.push(`<blockquote>${renderBlocks(quote.join('\n'), codeBlocks)}</blockquote>`)
      quote = []
    }
  }
  const flushAll = () => {
    flushPara()
    flushList()
    flushQuote()
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // 代码块占位
    const codeMatch = line.match(/^\u0000CODE(\d+)\u0000$/)
    if (codeMatch) {
      flushAll()
      out.push(codeBlocks[Number(codeMatch[1])] || '')
      continue
    }

    // 回复可见内容块（已解锁时渲染）
    const hideMatch = line.match(/^\u0000HIDE(\d+)\u0000$/)
    if (hideMatch) {
      flushAll()
      const inner = hideBlocks[Number(hideMatch[1])] || ''
      out.push(
        `<div class="hide-box"><div class="hide-box-head">${HIDE_OPEN_SVG}<span>回复可见内容</span></div><div class="hide-box-body">${inner ? renderMarkdown(inner) : ''}</div></div>`
      )
      continue
    }

    // 回复可见内容块（未解锁时的占位卡）
    if (line.trim() === '[[HIDE_LOCKED]]') {
      flushAll()
      out.push(
        `<div class="hide-locked"><span class="hide-locked-icon">${HIDE_LOCK_SVG}</span><div class="hide-locked-text"><b>回复后可见</b><p>本段内容需要回复本帖后查看，回复后刷新页面即可解锁。</p></div></div>`
      )
      continue
    }

    // 空行
    if (/^\s*$/.test(line)) {
      flushAll()
      continue
    }

    // 引用
    const quoteMatch = line.match(/^\s{0,3}>\s?(.*)$/)
    if (quoteMatch) {
      flushPara()
      flushList()
      quote.push(quoteMatch[1])
      quoteDepth++
      continue
    }
    flushQuote()

    // 标题
    const headMatch = line.match(/^\s{0,3}(#{1,4})\s+(.*?)\s*#*\s*$/)
    if (headMatch) {
      flushAll()
      const level = headMatch[1].length
      out.push(`<h${level}>${inline(headMatch[2])}</h${level}>`)
      continue
    }

    // 分隔线
    if (/^\s{0,3}([-*_])\s*(\1\s*){2,}$/.test(line)) {
      flushAll()
      out.push('<hr>')
      continue
    }

    // 表格
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      flushAll()
      const headCells = splitRow(line)
      i += 1
      const rows = []
      while (i + 1 < lines.length && lines[i + 1].includes('|') && lines[i + 1].trim() !== '') {
        i += 1
        rows.push(splitRow(lines[i]))
      }
      const th = headCells.map((c) => `<th>${inline(c)}</th>`).join('')
      const tr = rows
        .map((r) => `<tr>${headCells.map((_, idx) => `<td>${inline(r[idx] || '')}</td>`).join('')}</tr>`)
        .join('')
      out.push(`<div class="md-table-wrap"><table><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`)
      continue
    }

    // 列表
    const listMatch = line.match(/^\s{0,3}([-*+]|\d+\.)\s+(.*)$/)
    if (listMatch) {
      flushPara()
      const type = /\d+\./.test(listMatch[1]) ? 'ol' : 'ul'
      if (list && list.type !== type) flushList()
      if (!list) list = { type, items: [] }
      list.items.push(listMatch[2])
      continue
    }
    if (list) {
      // 列表项的续行
      if (/^\s{2,}\S/.test(line) && !isListItem(line)) {
        list.items[list.items.length - 1] += '\n' + line.trim()
        continue
      }
      flushList()
    }

    para.push(line)
  }
  flushAll()
  return out.join('\n')
}

// 渲染引用块内部（复用块级解析）
function renderBlocks(text, codeBlocks) {
  // 用同一个解析器处理，避免循环依赖：通过临时拼接再交给 renderMarkdown 不可行（会重复提取代码块），
  // 因此这里做一个简单的段落级渲染即可满足引用块的使用场景。
  const lines = text.split('\n')
  const parts = []
  let para = []
  let list = null
  const flush = () => {
    if (para.length) {
      parts.push(`<p>${inline(para.join('\n'))}</p>`)
      para = []
    }
    if (list) {
      const tag = list.type === 'ol' ? 'ol' : 'ul'
      parts.push(`<${tag}>${list.items.map((it) => `<li>${inline(it)}</li>`).join('')}</${tag}>`)
      list = null
    }
  }
  for (const line of lines) {
    if (/^\s*$/.test(line)) {
      flush()
      continue
    }
    const head = line.match(/^\s{0,3}(#{1,4})\s+(.*?)\s*#*\s*$/)
    if (head) {
      flush()
      parts.push(`<h${head[1].length}>${inline(head[2])}</h${head[1].length}>`)
      continue
    }
    const lm = line.match(/^\s{0,3}([-*+]|\d+\.)\s+(.*)$/)
    if (lm) {
      if (para.length) flush()
      const type = /\d+\./.test(lm[1]) ? 'ol' : 'ul'
      if (list && list.type !== type) flush()
      if (!list) list = { type, items: [] }
      list.items.push(lm[2])
      continue
    }
    if (list) flush()
    para.push(line)
  }
  flush()
  return parts.join('')
}
