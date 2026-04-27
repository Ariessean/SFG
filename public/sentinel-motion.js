/**
 * sentinel-motion.js
 * Framer Motion-quality animations for Sentinel Federal pages.
 * Pure Web Animations API + IntersectionObserver — no dependencies, no build step.
 */
;(function () {
  // ── Easing curves (mirrors Framer Motion defaults) ──────────────────────
  const EXPO   = 'cubic-bezier(0.23, 1, 0.32, 1)'        // ease-out-expo  (reveals)
  const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)'     // spring overshoot (hover/tap)
  const LINEAR = 'linear'

  // Track which elements have already animated (once-only)
  const done = new WeakSet()

  // ── Shared observer factory ──────────────────────────────────────────────
  function makeObserver(callback, margin = '-60px 0px') {
    return new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting || done.has(entry.target)) return
        done.add(entry.target)
        callback(entry.target)
      })
    }, { rootMargin: margin })
  }

  // ── 1. Header — slide down entrance ─────────────────────────────────────
  function initHeader() {
    const header = document.querySelector('header')
    if (!header) return
    header.animate(
      [{ opacity: 0, transform: 'translateY(-44px)' },
       { opacity: 1, transform: 'translateY(0)' }],
      { duration: 600, easing: EXPO, fill: 'forwards' }
    )
  }

  // ── 2. Main — page entrance fade-up ─────────────────────────────────────
  function initMainEntrance() {
    const main = document.querySelector('main')
    if (!main) return
    main.animate(
      [{ opacity: 0, transform: 'translateY(18px)' },
       { opacity: 1, transform: 'translateY(0)' }],
      { duration: 520, easing: EXPO, delay: 80, fill: 'forwards' }
    )
  }

  // ── 3. Section headings + tags — fade up ────────────────────────────────
  function initSectionHeaders() {
    const targets = document.querySelectorAll(
      'main h1, main h2, main h3, ' +
      'main .inline-flex:first-child, main .rounded-full:first-child, ' +
      'main > section > p:first-of-type, main > section > div > p:first-of-type'
    )

    const obs = makeObserver(el => {
      el.animate(
        [{ opacity: 0, transform: 'translateY(22px)' },
         { opacity: 1, transform: 'translateY(0)' }],
        { duration: 600, easing: EXPO, fill: 'forwards' }
      )
    }, '-50px 0px')

    targets.forEach(el => {
      if (el.closest('header') || el.closest('nav')) return
      el.style.opacity = '0'
      obs.observe(el)
    })
  }

  // ── 4. Grid cards — stagger fade-up ─────────────────────────────────────
  function initGridStagger() {
    const grids = document.querySelectorAll('main .grid')

    grids.forEach(grid => {
      const cards = Array.from(
        grid.querySelectorAll(':scope > div, :scope > a, :scope > article, :scope > li')
      ).filter(c => c.children.length > 0)

      if (cards.length < 2) return  // skip trivial grids

      cards.forEach(c => { c.style.opacity = '0' })

      const obs = makeObserver(() => {
        cards.forEach((card, i) => {
          card.animate(
            [{ opacity: 0, transform: 'translateY(26px)' },
             { opacity: 1, transform: 'translateY(0)' }],
            { duration: 560, easing: EXPO, delay: 90 + i * 85, fill: 'forwards' }
          )
        })
      }, '-30px 0px')

      obs.observe(grid)
    })
  }

  // ── 5. Flex-row list items (non-grid staggered rows) ────────────────────
  function initListStagger() {
    // Target lists of sibling divs inside section containers
    document.querySelectorAll('main section, main > div').forEach(section => {
      // Find groups of ≥3 sibling divs that look like list rows
      const directDivs = Array.from(section.children).filter(c =>
        c.tagName === 'DIV' &&
        !c.classList.contains('grid') &&
        c.className.includes('flex') &&
        !c.closest('header')
      )
      if (directDivs.length < 3) return

      directDivs.forEach(c => { c.style.opacity = '0' })

      const obs = makeObserver(() => {
        directDivs.forEach((el, i) => {
          el.animate(
            [{ opacity: 0, transform: 'translateX(-16px)' },
             { opacity: 1, transform: 'translateX(0)' }],
            { duration: 480, easing: EXPO, delay: 80 + i * 60, fill: 'forwards' }
          )
        })
      }, '-30px 0px')

      obs.observe(section)
    })
  }

  // ── 6. Metric counters ───────────────────────────────────────────────────
  function initCounters() {
    // Target large number displays in dark metric strips
    const els = document.querySelectorAll(
      '.glass-panel-dark .text-3xl, ' +
      '.glass-panel-dark .text-4xl, ' +
      '[id*="metric"] .text-3xl, ' +
      '[id*="stat"] .text-3xl'
    )

    els.forEach(el => {
      const raw = el.textContent.trim()
      // Parse: optional $, digits with commas/dots, optional K/M/B/%/+
      const m = raw.match(/^([\$]?)([0-9][0-9,.]*?)([KMB%+]?)$/)
      if (!m) return

      const prefix  = m[1]
      const numStr  = m[2].replace(/,/g, '')
      const suffix  = m[3]
      const target  = parseFloat(numStr)
      if (isNaN(target) || target === 0) return

      const isFloat = numStr.includes('.')

      const obs = makeObserver(() => {
        const start = performance.now()
        const dur   = 1400

        function tick(now) {
          const p   = Math.min((now - start) / dur, 1)
          const eased = 1 - Math.pow(1 - p, 3)     // cubic ease-out
          const val   = eased * target

          el.textContent = prefix +
            (isFloat ? val.toFixed(1) : Math.floor(val).toLocaleString()) +
            suffix

          if (p < 1) requestAnimationFrame(tick)
        }

        requestAnimationFrame(tick)
      }, '-40px 0px')

      obs.observe(el)
    })
  }

  // ── 7. Progress bar width reveal ────────────────────────────────────────
  function initProgressBars() {
    // Tailwind w-[N%] bars and inline style="width: N%"
    document.querySelectorAll('[style*="width"]').forEach(bar => {
      if (!bar.closest('main')) return
      const m = (bar.getAttribute('style') || '').match(/width\s*:\s*(\d+)%/)
      if (!m) return

      const target = m[1] + '%'
      bar.style.width = '0%'
      bar.style.transition = 'none'

      const obs = makeObserver(() => {
        bar.animate(
          [{ width: '0%' }, { width: target }],
          { duration: 900, easing: EXPO, delay: 250, fill: 'forwards' }
        )
      }, '-40px 0px')

      obs.observe(bar)
    })
  }

  // ── 8. Card spring hover ─────────────────────────────────────────────────
  function initCardHover() {
    document.querySelectorAll('main .glass-panel').forEach(card => {
      // Skip sticky filter bars and nav elements
      if (
        card.closest('header') ||
        card.classList.contains('sticky') ||
        card.id === 'module-filters'
      ) return

      card.style.willChange = 'transform'

      card.addEventListener('mouseenter', () => {
        card.animate(
          [{ transform: 'translateY(-5px) scale(1.012)' }],
          { duration: 300, easing: SPRING, fill: 'forwards' }
        )
      })
      card.addEventListener('mouseleave', () => {
        card.animate(
          [{ transform: 'translateY(0px) scale(1)' }],
          { duration: 260, easing: EXPO, fill: 'forwards' }
        )
      })
    })
  }

  // ── 9. Button spring press ───────────────────────────────────────────────
  function initButtonSpring() {
    // Primary CTAs: bg-sentinel-navy, bg-sentinel-red, or bg-sentinel-blue classes
    document.querySelectorAll(
      'button[class*="bg-sentinel"], button[class*="bg-red"], ' +
      'a[class*="bg-sentinel"], a[class*="bg-red"]'
    ).forEach(btn => {
      btn.style.willChange = 'transform'

      btn.addEventListener('mouseenter', () => {
        btn.animate(
          [{ transform: 'scale(1.04) translateY(-1px)' }],
          { duration: 200, easing: SPRING, fill: 'forwards' }
        )
      })
      btn.addEventListener('mouseleave', () => {
        btn.animate(
          [{ transform: 'scale(1) translateY(0)' }],
          { duration: 200, easing: EXPO, fill: 'forwards' }
        )
      })
      btn.addEventListener('mousedown', () => {
        btn.animate(
          [{ transform: 'scale(0.96)' }],
          { duration: 80, fill: 'forwards' }
        )
      })
      btn.addEventListener('mouseup', () => {
        btn.animate(
          [{ transform: 'scale(1)' }],
          { duration: 220, easing: SPRING, fill: 'forwards' }
        )
      })
    })
  }

  // ── 10. Badge / pill pop-in ──────────────────────────────────────────────
  function initBadgePopIn() {
    const badges = document.querySelectorAll(
      'main .inline-flex, main span[class*="rounded-full"], main span[class*="rounded"][class*="px"]'
    )

    const obs = makeObserver(el => {
      el.animate(
        [{ opacity: 0, transform: 'scale(0.78)' },
         { opacity: 1, transform: 'scale(1)' }],
        { duration: 380, easing: SPRING, delay: 120, fill: 'forwards' }
      )
    }, '-20px 0px')

    badges.forEach(badge => {
      // Skip badges that are structural containers (have many children)
      if (badge.closest('header') || badge.closest('nav')) return
      if (badge.querySelectorAll(':scope > *').length > 3) return
      badge.style.opacity = '0'
      obs.observe(badge)
    })
  }

  // ── 11. Footer fade-up ───────────────────────────────────────────────────
  function initFooter() {
    const footer = document.querySelector('footer')
    if (!footer) return

    const obs = makeObserver(() => {
      footer.animate(
        [{ opacity: 0, transform: 'translateY(20px)' },
         { opacity: 1, transform: 'translateY(0)' }],
        { duration: 500, easing: EXPO, fill: 'forwards' }
      )
    }, '0px 0px')

    footer.style.opacity = '0'
    obs.observe(footer)
  }

  // ── Boot ─────────────────────────────────────────────────────────────────
  function boot() {
    initHeader()
    initMainEntrance()
    initSectionHeaders()
    initGridStagger()
    initListStagger()
    initCounters()
    initProgressBars()
    initCardHover()
    initButtonSpring()
    initBadgePopIn()
    initFooter()
    initMobileMenu()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot)
  } else {
    boot()
  }

  // ── Mobile hamburger menu ────────────────────────────────────────────────────
  function initMobileMenu () {
    const header     = document.getElementById('header')
    if (!header) return

    const hamburger  = header.querySelector('button.md\\:hidden')
    const desktopNav = header.querySelector('nav')
    if (!hamburger || !desktopNav) return

    // ── Build overlay ──────────────────────────────────────────────────────────
    const overlay = document.createElement('div')
    overlay.id = 'mobile-menu-overlay'
    Object.assign(overlay.style, {
      position:        'fixed',
      inset:           '0',
      zIndex:          '48',
      background:      'rgba(13,28,46,0.25)',
      backdropFilter:  'blur(2px)',
      opacity:         '0',
      transition:      'opacity 0.3s ease',
      pointerEvents:   'none',
    })

    // ── Build menu card ────────────────────────────────────────────────────────
    const menu = document.createElement('div')
    menu.id = 'mobile-menu'
    Object.assign(menu.style, {
      position:        'fixed',
      top:             '100px',  // clears the floating header pill + gap
      left:            '12px',
      right:           '12px',
      zIndex:          '49',
      background:      'rgba(255,255,255,0.92)',
      backdropFilter:  'blur(28px)',
      WebkitBackdropFilter: 'blur(28px)',
      borderRadius:    '20px',
      border:          '1px solid rgba(255,255,255,0.35)',
      boxShadow:       '0 24px 64px rgba(13,28,46,0.22), 0 4px 20px rgba(13,28,46,0.10)',
      padding:         '8px 0 12px',
      overflow:        'hidden',
      transform:       'translateY(-24px)',
      opacity:         '0',
      transition:      'transform 0.42s cubic-bezier(0.23,1,0.32,1), opacity 0.3s ease',
      pointerEvents:   'none',
      willChange:      'transform, opacity',
    })

    // Clone nav links from desktop nav + API Tester button if present
    const apiBtn = header.querySelector('#api-tester-btn')
    const navLinks = [
      ...Array.from(desktopNav.querySelectorAll('a')),
      ...(apiBtn ? [apiBtn] : [])
    ]
    navLinks.forEach((link, i) => {
      const item = document.createElement('a')
      item.href = link.getAttribute('href') || '#'
      const icon  = link.querySelector('i')
      const label = link.textContent.trim().replace(/\s+/g, ' ')
      item.innerHTML = (icon ? `<i class="${icon.className}" style="font-size:13px;width:16px;text-align:center"></i> ` : '') + label
      Object.assign(item.style, {
        display:        'flex',
        alignItems:     'center',
        gap:            '10px',
        padding:        '13px 22px',
        fontSize:       '14px',
        fontWeight:     '500',
        color:          '#0d1c2e',
        textDecoration: 'none',
        borderBottom:   i < navLinks.length - 1 ? '1px solid rgba(0,0,0,0.06)' : 'none',
        transition:     'background 0.15s',
        opacity:        '0',
        transform:      'translateX(-8px)',
      })
      item.addEventListener('mouseenter', () => { item.style.background = 'rgba(51,97,144,0.07)' })
      item.addEventListener('mouseleave', () => { item.style.background = '' })
      menu.appendChild(item)
    })

    document.body.appendChild(overlay)
    document.body.appendChild(menu)

    // ── Toggle logic ───────────────────────────────────────────────────────────
    let isOpen = false

    function openMenu () {
      isOpen = true
      overlay.style.opacity      = '1'
      overlay.style.pointerEvents = 'auto'
      menu.style.opacity         = '1'
      menu.style.transform       = 'translateY(0)'
      menu.style.pointerEvents   = 'auto'
      hamburger.innerHTML        = '<i class="fa-solid fa-xmark" style="font-size:16px"></i>'

      // Stagger child links in
      Array.from(menu.querySelectorAll('a')).forEach((el, i) => {
        setTimeout(() => {
          el.style.transition = 'opacity 0.3s ease, transform 0.35s cubic-bezier(0.23,1,0.32,1), background 0.15s'
          el.style.opacity    = '1'
          el.style.transform  = 'translateX(0)'
        }, 60 + i * 55)
      })
    }

    function closeMenu () {
      isOpen = false
      overlay.style.opacity      = '0'
      overlay.style.pointerEvents = 'none'
      menu.style.opacity         = '0'
      menu.style.transform       = 'translateY(-24px)'
      menu.style.pointerEvents   = 'none'
      hamburger.innerHTML        = '<i class="fa-solid fa-bars"></i>'

      // Reset link positions for next open
      setTimeout(() => {
        Array.from(menu.querySelectorAll('a')).forEach(el => {
          el.style.transition = ''
          el.style.opacity    = '0'
          el.style.transform  = 'translateX(-8px)'
        })
      }, 380)
    }

    hamburger.addEventListener('click', e => { e.stopPropagation(); isOpen ? closeMenu() : openMenu() })
    overlay.addEventListener('click', closeMenu)
    menu.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu))
  }
})()
