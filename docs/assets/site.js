// A plain link still opens the corresponding media without JavaScript.
const one = selector => document.querySelector(selector)
const t = (zh, en) => document.documentElement.lang === 'en' ? en : zh
const direct = event => !event.defaultPrevented && !event.ctrlKey &&
  !event.metaKey && !event.altKey && !event.shiftKey && event.button === 0
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
const notice = one('.notice')
let noticeTimer
function notify(copy) {
  clearTimeout(noticeTimer)
  notice.textContent = copy
  noticeTimer = setTimeout(() => { notice.textContent = '' }, 3000)
}

function gallery(group) {
  const name = group.dataset.gallery
  const target = one('#' + name + '-screen')
  const preview = target.querySelector('a')
  const image = preview.querySelector('img')
  const options = Array.from(group.children)
  group.setAttribute('role', 'tablist')
  if (name === 'study') group.setAttribute('aria-orientation', 'vertical')
  target.setAttribute('role', 'tabpanel')
  function select(choice, focus = false) {
    if (!choice) return
    options.forEach(tab => {
      tab.setAttribute('aria-selected', tab === choice ? 'true' : 'false')
      tab.tabIndex = tab === choice ? 0 : -1
    })
    if (focus) choice.focus()
    target.setAttribute('aria-labelledby', choice.id)
    const label = choice.dataset.name + t(name === 'games' ? '实战棋盘' : '界面', ' preview')
    preview.href = choice.href
    preview.setAttribute('aria-label', t('放大', 'Enlarge ') + label)
    image.alt = label
    if (choice.dataset.copy) one('#game-info').textContent = choice.dataset.copy
    if (image.src !== choice.href) {
      const width = name === 'games' ? 1400 : 1380
      image.srcset = `assets/boards/${choice.dataset.key}.webp 708w, ${choice.href} ${width}w`
      image.src = choice.href
      if (!reduceMotion.matches && image.animate) {
        image.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 210 })
      }
    }
  }
  options.forEach((tab, i) => {
    tab.setAttribute('role', 'tab')
    tab.setAttribute('aria-controls', target.id)
    tab.addEventListener('click', event => {
      if (!direct(event)) return
      event.preventDefault()
      select(tab)
    })
    tab.addEventListener('keydown', event => {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      const width = getComputedStyle(group).gridTemplateColumns.split(' ').length
      let next
      switch (event.key) {
        case 'ArrowRight': next = i + 1; break
        case 'ArrowLeft': next = i - 1; break
        case 'ArrowDown': next = i + width; break
        case 'ArrowUp': next = i - width; break
        case 'Home': next = 0; break
        case 'End': next = options.length - 1; break
        case ' ': next = i; break
        default: return
      }
      event.preventDefault()
      select(options[(next + options.length) % options.length], true)
    })
  })
  select(options[0])
  return select
}

document.querySelectorAll('[data-gallery]').forEach(group => {
  const select = gallery(group)
  if (group.dataset.gallery !== 'games') return
  document.querySelectorAll('[data-board]').forEach(cover => {
    cover.addEventListener('click', event => {
      if (direct(event)) select(one('#pick-' + cover.dataset.board))
    })
  })
})

const lightbox = one('#lightbox')
const picture = one('.media')
const controls = one('.controls')
const playback = one('[data-playback]')
let media, playing
function setPlayback(play) {
  playing = play
  const img = new Image()
  img.alt = media.label
  img.addEventListener('error', () => {
    if (picture.contains(img)) {
      picture.textContent = t('图片未能加载，请打开原图重试。', 'Could not load this image. Try the original link.')
    }
  }, { once: true })
  img.src = play ? media.url : media.still
  picture.replaceChildren(img)
  playback.textContent = play ? t('停止播放', 'Stop animation') : t('重新播放', 'Replay')
}

if (typeof lightbox.showModal === 'function') {
  document.querySelectorAll('[data-movie], .expand').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog')
    link.addEventListener('click', event => {
      if (!direct(event)) return
      event.preventDefault()
      const gif = Boolean(link.dataset.movie)
      media = {
        url: link.href,
        still: gif ? link.href.replace(/\.gif$/, '.png') : link.href,
        label: gif ? link.textContent.trim() : link.querySelector('img').alt
      }
      one('#media-title').textContent = media.label
      one('#original').href = media.url
      lightbox.classList.toggle('gif', gif)
      controls.hidden = !gif
      if (gif) one('[data-save]').href = media.url
      setPlayback(gif)
      lightbox.showModal()
    })
  })
}
playback.addEventListener('click', () => setPlayback(!playing))
one('[data-close]').addEventListener('click', () => lightbox.close())
lightbox.addEventListener('click', event => {
  if (event.target !== lightbox) return
  const box = lightbox.getBoundingClientRect()
  if (event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom) lightbox.close()
})
lightbox.addEventListener('close', () => {
  picture.replaceChildren()
  media = null
})

async function copy(text, success) {
  try {
    await navigator.clipboard.writeText(text)
    notify(success)
  } catch {
    const box = one('#copybox')
    if (!box.showModal) {
      window.prompt(t('手动复制', 'Copy manually'), text)
      return
    }
    const input = box.querySelector('textarea')
    input.value = text
    box.showModal()
    input.focus()
    input.select()
  }
}

const commands = one('[data-copy-code]')
commands.hidden = false
commands.addEventListener('click', () => copy(one('#commands').textContent, t('启动命令已复制', 'Commands copied')))
const share = one('[data-share]')
const copyURL = one('[data-copy-url]')
copyURL.hidden = false
copyURL.addEventListener('click', () => copy(one('link[rel="canonical"]').href, t('已复制项目展示页链接', 'Project link copied')))
if (!navigator.share) copyURL.className = 'btn btn--primary'
share.hidden = !navigator.share
share.addEventListener('click', async () => {
  const url = one('link[rel="canonical"]').href
  if (navigator.share) {
    try {
      await navigator.share({ title: document.title, url })
      return
    } catch (error) {
      if (error.name === 'AbortError') return
    }
  }
  await copy(url, t('已复制项目展示页链接', 'Project link copied'))
})

const menu = one('.nav__toggle')
const nav = one('.nav')
menu.hidden = false
new MutationObserver(() => {
  const opened = menu.getAttribute('aria-expanded') === 'true'
  for (const area of document.querySelectorAll('main, footer')) area.inert = opened
  if (opened) one('#nav .nav__link').focus({ preventScroll: true })
}).observe(menu, { attributes: true, attributeFilter: ['aria-expanded'] })
const sections = Array.from(document.querySelectorAll('main > section, footer#share'))
const links = Array.from(document.querySelectorAll('a.nav__link'))
const markCurrent = () => {
  const current = sections.find(el => {
    const box = el.getBoundingClientRect()
    return box.top <= innerHeight * .45 && box.bottom >= innerHeight * .45
  })
  for (const a of links) {
    if (current && a.hash === '#' + current.id) a.setAttribute('aria-current', 'location')
    else a.removeAttribute('aria-current')
  }
}
let pending = false
function markOnFrame() {
  if (pending) return
  pending = true
  requestAnimationFrame(() => {
    markCurrent()
    pending = false
  })
}
window.addEventListener('scroll', markOnFrame, { passive: true })
window.addEventListener('resize', markOnFrame)
markCurrent()
