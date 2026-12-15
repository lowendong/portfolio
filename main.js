'use strict'

const root = document.documentElement
const nav = document.getElementById('nav')
const menu = document.querySelector('.menu')
const theme = document.querySelector('.theme')
const copy = document.querySelector('.copy')
const output = document.querySelector('output')

root.classList.add('enhanced')
menu.hidden = theme.hidden = false
if (copy) copy.hidden = false

function reflectTheme() {
  const dark = root.dataset.theme === 'dark'
  theme.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode')
  document.querySelector('meta[name="theme-color"]').content = dark ? '#060d1a' : '#fcfbf9'
}
reflectTheme()
theme.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'
  reflectTheme()
  try { localStorage.setItem('led-combined-theme', root.dataset.theme) } catch {}
})

function showMenu(open) {
  nav.classList.toggle('expanded', open)
  menu.setAttribute('aria-expanded', String(open))
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation')
}
menu.addEventListener('click', () => {
  const open = !nav.classList.contains('expanded')
  showMenu(open)
  if (open) nav.querySelector('a').focus({preventScroll: true})
})
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) showMenu(false)
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('expanded')) {
    showMenu(false)
    menu.focus()
  }
})
document.addEventListener('focusin', e => {
  if (!e.target.closest('.bar')) showMenu(false)
})
matchMedia('(min-width: 746px)').addEventListener('change', () => showMenu(false))

const sections = [...document.querySelectorAll('main > section')]
const links = document.querySelectorAll('.bar a[href^="#"]')
function markLocation() {
  const line = Math.min(innerHeight * 0.32, 270)
  const current = sections.filter(section => section.getBoundingClientRect().top <= line).pop()
  const atEnd = scrollY + innerHeight >= root.scrollHeight - 3
  const id = atEnd ? 'contact' : current?.id || 'about'
  for (const link of links) {
    if (link.hash === '#' + id) link.setAttribute('aria-current', 'location')
    else link.removeAttribute('aria-current')
  }
}
let queued = false
function updateLocation() {
  if (queued) return
  queued = true
  requestAnimationFrame(() => { markLocation(); queued = false })
}
addEventListener('scroll', updateLocation, {passive: true})
addEventListener('resize', updateLocation)
markLocation()

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) {
      e.target.classList.add('seen')
      observer.unobserve(e.target)
    }
  })
  document.querySelectorAll('.section h2').forEach(node => observer.observe(node))
}

// Without JavaScript the full set of original charts remains visible.
const chartGallery = document.querySelector('.chart-gallery')
if (chartGallery) {
  const charts = [...chartGallery.querySelectorAll('[data-chart]')]
  const controls = chartGallery.querySelector('.chart-options')
  function selectChart(active) {
    charts.forEach((chart, index) => {
      chart.hidden = index !== active
      controls.children[index].setAttribute('aria-pressed', String(index === active))
    })
  }
  charts.forEach((chart, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = chart.dataset.chart
    button.addEventListener('click', () => selectChart(index))
    controls.append(button)
  })
  selectChart(0)
  controls.hidden = false
}

const carousel = document.querySelector('.project-carousel')
if (carousel) {
  // Preserve links to case studies from the previous single-page portfolio.
  const track = carousel.querySelector('.project-grid')
  const cards = track.children
  const oldProject = location.hash.match(/^#([\w-]+)-details$/)
  if (oldProject) {
    const card = Array.from(cards).find(item => item.id === oldProject[1])
    if (card) location.replace(card.querySelector('.project-preview').href)
  }

  const controls = carousel.querySelector('.carousel-controls')
  const status = controls.querySelector('[role="status"]')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let columns, step, last, target, settleTimer

  function firstVisible() {
    return Math.max(0, Math.min(last, Math.round(track.scrollLeft / step)))
  }

  function announce() {
    target = null
    if (!last) return
    const first = firstVisible()
    const names = Array.from(cards).slice(first, first + columns).map(card => card.querySelector('h3').textContent)
    status.textContent = 'Showing ' + names.join(', ') + '. ' + cards.length + ' projects in total.'
  }

  function measure() {
    const style = getComputedStyle(track)
    columns = Number(style.getPropertyValue('--columns'))
    last = Math.max(0, cards.length - columns)
    controls.hidden = !last
    step = (track.getBoundingClientRect().width + parseFloat(style.columnGap)) / columns
    announce()
  }

  function move(direction) {
    if (!last) return
    // Count rapid clicks from the last requested group while scrolling is in progress.
    const start = target ?? firstVisible()
    if (direction > 0) {
      target = start === last ? 0 : Math.min(last, (Math.floor(start / columns) + 1) * columns)
    } else {
      target = start === 0 ? last : (Math.ceil(start / columns) - 1) * columns
    }
    const wrapped = direction * (target - start) < 0
    const jump = reducedMotion.matches || wrapped
    track.scrollTo({left: target * step, behavior: jump ? 'instant' : 'smooth'})
  }

  controls.querySelector('.previous').addEventListener('click', () => move(-1))
  controls.querySelector('.next').addEventListener('click', () => move(1))
  carousel.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !last) return
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const direction = event.key === 'ArrowLeft' ? -1 : 1
    const card = event.target.closest('.project')
    if (!card) return move(direction)
    // Keep the same action focused when navigating between projects.
    const next = direction > 0 ? card.nextElementSibling || cards[0] : card.previousElementSibling || cards[cards.length - 1]
    const action = [...card.querySelectorAll('a')].indexOf(event.target)
    next.querySelectorAll('a')[action]?.focus()
  })
  track.addEventListener('scroll', () => {
    clearTimeout(settleTimer)
    settleTimer = setTimeout(announce, 120)
  }, {passive: true})
  measure()
  new ResizeObserver(measure).observe(track)
  new MutationObserver(measure).observe(track, {childList: true})
}

let messageTimer
copy?.addEventListener('click', async () => {
  const email = document.querySelector('.email')
  try {
    await navigator.clipboard.writeText(email.textContent.trim())
    output.value = 'Email address copied'
    copy.classList.add('done')
  } catch {
    const range = document.createRange()
    range.selectNodeContents(email)
    const selection = getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    output.value = 'Email selected. Use your device’s Copy command.'
  }
  clearTimeout(messageTimer)
  messageTimer = setTimeout(() => {
    output.value = ''
    copy.classList.remove('done')
  }, 3000)
})

// An animated field of connections in the introduction. Keep only a few
// neighbours per point so high-density and narrow screens stay legible.
function drawNetwork(canvas) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const hero = canvas.parentElement
  const speedMultiplier = 3
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const pointer = {x: -1000, y: -1000}
  let width, height, reach, nodes
  let visible = true
  let frame = 0
  let last = 0
  let elapsed = 0
  const darkInk = ['#7989ff', '#53c9eb', '#8682fa', '#4fa7ed']
  const lightInk = ['#4050c7', '#037ba0', '#625cce', '#136aad']

  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    const ratio = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    reach = Math.min(170, Math.max(107, width * .125))
    const count = Math.min(160, Math.max(34, Math.round(width * height / 10800)))
    // Start from the same arrangement at each size to avoid jumps on resize.
    let seed = 14733
    function rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    nodes = Array.from({length: count}, (_, i) => ({
      x0: (i % 4 === 0 ? .58 + rand() * .42 : rand()) * width,
      y0: rand() * height,
      speed: .09 + rand() * .16,
      phase: rand() * 2 * Math.PI,
      radius: 1.1 + rand() * 1.35,
      shade: Math.floor(rand() * 4)
    }))
    paint()
  }
  function line(a, b, color, opacity) {
    ctx.strokeStyle = color
    ctx.globalAlpha = opacity
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
  }
  function paint() {
    ctx.clearRect(0, 0, width, height)
    const dark = root.dataset.theme === 'dark'
    const ink = dark ? darkInk : lightInk
    ctx.lineWidth = .92
    for (const n of nodes) {
      const t = n.phase + elapsed * n.speed * speedMultiplier
      n.x = n.x0 + Math.cos(t) * 30
      n.y = n.y0 + Math.sin(t * 1.23) * 24
      const focus = Math.max(0, 1 - Math.hypot(n.x - pointer.x, n.y - pointer.y) / 177)
      n.strength = (dark ? .65 : .42) + .3 * focus
      if (n.x < width * .62 || width < 720) n.strength *= .48
      if (focus > 0) line(n, pointer, ink[n.shade], .46 * focus)
    }
    for (const [i, n] of nodes.entries()) {
      const color = ink[n.shade]
      let edges = 0
      for (let j = i + 1; j < nodes.length && edges < 4; j++) {
        const m = nodes[j]
        const dx = m.x - n.x
        const dy = m.y - n.y
        const length2 = dx * dx + dy * dy
        if (length2 > reach * reach) continue
        const weight = 1 - Math.sqrt(length2) / reach
        line(n, m, color, weight * .48 * Math.min(n.strength, m.strength))
        edges++
      }
      ctx.fillStyle = color
      ctx.globalAlpha = n.strength * .15
      ctx.beginPath()
      ctx.arc(n.x, n.y, n.radius * 2.2, 0, 2 * Math.PI)
      ctx.fill()
      ctx.globalAlpha = n.strength
      ctx.beginPath()
      ctx.arc(n.x, n.y, n.radius, 0, 2 * Math.PI)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  function tick(now) {
    if (now - last >= 16) {
      elapsed += Math.min(now - last, 75) / 1000
      last = now
      paint()
    }
    frame = requestAnimationFrame(tick)
  }
  function sync() {
    cancelAnimationFrame(frame)
    if (!visible || document.hidden) return
    paint()
    if (!still.matches) frame = requestAnimationFrame(tick)
  }
  hero.addEventListener('pointermove', e => {
    if (still.matches || e.pointerType !== 'mouse') return
    const bounds = canvas.getBoundingClientRect()
    pointer.x = e.clientX - bounds.left
    pointer.y = e.clientY - bounds.top
  })
  hero.addEventListener('pointerleave', () => { pointer.x = pointer.y = -1000 })
  theme.addEventListener('click', paint)
  document.addEventListener('visibilitychange', sync)
  still.addEventListener('change', sync)
  resize()
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero)
  else addEventListener('resize', resize)
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    }).observe(hero)
  } else sync()
}
const network = document.getElementById('network')
if (network) drawNetwork(network)
