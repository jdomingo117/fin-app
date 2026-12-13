import { expect, test, type Locator } from '@playwright/test'

/** Audit rendered chrome on the signed-in route. Text supplied by financial
 * records can opt out of casing with data-console-record-label. */
export async function collectConsoleChrome(root: Locator) {
  return root.evaluate(scope => {
    const issues = { casing: [] as string[], moduleTitles: [] as string[], accents: [] as string[],
      controls: [] as string[], defaultAccents: [] as string[], defaultOutlines: [] as string[],
      focusRings: [] as string[], controlContrast: [] as string[], dates: [] as string[], spelling: [] as string[], unsignedColour: [] as string[] }
    const checked = { labels: 0, moduleTitles: 0, controls: 0, accentControls: 0, focusedElements: 0, focusRings: 0, textNodes: 0, spelling: 0 }
    const ignored = '[aria-hidden="true"], [hidden], [inert]'
    const visible = (element: Element) => !element.closest(ignored) && element.getClientRects().length > 0
      && getComputedStyle(element).visibility === 'visible'
    const description = (element: Element) => {
      const labels = element instanceof HTMLInputElement ? [...(element.labels ?? [])].map(label => label.textContent).join(' ') : ''
      return (element.getAttribute('aria-label') || labels || element.textContent || element.tagName)
        .replace(/\s+/g, ' ').trim().slice(0, 100)
    }
    const allowedAcronyms = new Set(['CSV', 'AUD', 'USD', 'FY', 'YTD', 'ID', 'NAV', 'API', 'ETF', 'GST', 'PDF', 'OFX', 'OK', 'HALCYON', 'UP'])
    const properNouns = /\b(?:Back to Home|Control Centre|Halcyon|HALCYON|Strategic projections|Up Bank|High-interest savings|Net Worth|Market Grocer|New South Wales)\b/g
    const designLabel = 'button, a, label, [role="tab"], [role="columnheader"], [role="rowheader"], th, legend, summary, h1, h2, h3, h4, h5, h6, option, [data-console-label]'
    const recordLabel = '[data-console-record-label], .console-activity-card, .react-flow__node, .console-chart-values table'
    const classicAccent = /(?:#(?:11b596|08735f|16c7a4|3ad9bd)\b|rgb\(\s*(?:17,\s*181,\s*150|8,\s*115,\s*95|22,\s*199,\s*164|58,\s*217,\s*189)\s*\))/i
    const date = /\b(?:19|20)\d{2}-(?:0[1-9]|1[0-2])(?:-\d{2})?\b|\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.? (?:[1-9]|[12]\d|3[01])\b/i
    const usSpelling = /\b(?!(?:(?:cap|down|over|re|up)?siz|priz|seiz)\w*\b)(?:[a-z]+(?:iz|yz)(?:e[ds]?|ing|ations?|ers?|able)|behaviors?|favorites?|(?:re|multi)?color(?:s|ed|ing|ful|less)?|center(?:s|ed|ing)?|cancel(?:ed|ing)|label(?:ed|ing)|model(?:ed|ing))\b/gi
    const emptyState = '[data-console-empty-state], .console-art-empty'
    const forcedColours = matchMedia('(forced-colors: active)').matches
    const keyTarget = 'button, a, input, select, textarea, summary, [data-focus-ring], [tabindex], [role="button"]'
    function checkSpelling(value: string) {
      checked.spelling++
      issues.spelling.push(...(value.match(usSpelling) ?? []))
    }
    function hasFocusRing(element: Element, style: CSSStyleDeclaration) {
      if (element.matches('.react-flow__controls-button')) {
        return style.outlineStyle === 'solid' && style.outlineWidth === '2px' && style.outlineOffset === '-3px'
      }
      const tile = element.matches('.console-section')
      const edge = tile ? element.querySelector('.console-focus-decoration[data-layer="edge"]')
        : element.closest('.console-volume-track') ?? element
      if (!edge) return false
      const ink = getComputedStyle(edge)
      if (tile && style.outlineStyle !== 'none') return false
      if (forcedColours) {
        return ink.outlineStyle === 'solid' && ink.outlineWidth === '2px' && ink.outlineOffset === '3px'
      }
      if (ink.outlineStyle !== 'none') return false
      const scale = tile ? edge.getBoundingClientRect().width / (edge as HTMLElement).offsetWidth : 1
      const shadows = [...ink.boxShadow.matchAll(/(rgba?\([^)]+\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px\s+([\d.]+)px/g)]
      const spread = (shadow: RegExpMatchArray, expected: number) =>
        Number(shadow[2]) === 0 && Number(shadow[3]) === 0 && Number(shadow[4]) === 0
        && Math.abs(Number(shadow[5]) * scale - expected) < 0.15
      const rounded = (!tile && !element.closest('.console-settings-preferences')) || parseFloat(ink.borderRadius) > 0
      return rounded && (!tile || Number(ink.opacity) > .99) && !ink.boxShadow.includes('inset')
        && shadows.length === 2 && spread(shadows[0], 3) && spread(shadows[1], 6)
        && shadows[0][1] === 'rgba(6, 8, 16, 0.85)' && shadows[1][1] === 'rgb(255, 255, 255)'
    }
    const colorProbe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    function rgb(color: string) {
      colorProbe.clearRect(0, 0, 1, 1)
      colorProbe.fillStyle = color
      colorProbe.fillRect(0, 0, 1, 1)
      return colorProbe.getImageData(0, 0, 1, 1).data
    }
    const signColours = new Map<string, boolean>()
    function checkSignedColour(value: string, colour: string) {
      if (forcedColours) return
      if (!signColours.has(colour)) {
        const [r, g, b, opacity] = rgb(colour)
        const red = r - g >= 32 && r - b >= 32 && g <= b + 30
        const green = g - r >= 24 && g - b >= 18
        signColours.set(colour, opacity > 0 && (red || green))
      }
      if (signColours.get(colour) && !/[+−-]\s*(?:[$€£]\s*)?\d/u.test(value)) issues.unsignedColour.push(value.trim())
    }
    function luminance(color: string) {
      const [r, g, b, alpha] = rgb(color)
      if (alpha !== 255) return NaN
      const linear = (channel: number) => channel <= 10.31475 ? channel / 3294.6 : ((channel / 255 + .055) / 1.055) ** 2.4
      return .2126 * linear(r) + .7152 * linear(g) + .0722 * linear(b)
    }
    function checkControlContrast(element: Element, style: CSSStyleDeclaration) {
      if (forcedColours || element.matches(':disabled')) return
      const icon = element.matches('.react-flow__controls-button') ? element.querySelector('svg') : null
      if (!icon && !element.matches('[data-control-kind="chip"][aria-pressed="true"]')) return
      const ink = luminance(icon ? getComputedStyle(icon).fill : style.color)
      const fill = luminance(style.backgroundColor)
      const ratio = (Math.max(ink, fill) + .05) / (Math.min(ink, fill) + .05)
      if (!(ratio >= (icon ? 3 : 4.5))) issues.controlContrast.push(description(element))
    }
    function checkRenderedCase(value: string, textStyle: CSSStyleDeclaration) {
      const text = value.replace(/\s+/g, ' ').trim()
      const words = text.replace(properNouns, '').match(/[A-Za-z][A-Za-z'-]*/g) ?? []
      const principal = words.filter(word => !allowedAcronyms.has(word))
      if (!principal.length) return
      const transforms = textStyle.textTransform.split(' ')
      if (principal.every(word => /^[A-Z]{2,}$/.test(word)) || transforms.includes('uppercase')
        || /(?:small|petite)-caps/.test(textStyle.fontVariantCaps)) {
        issues.casing.push(text.toUpperCase())
      } else if (transforms.includes('capitalize') && principal.length > 1) {
        issues.casing.push(text.replace(/\b\p{L}/gu, letter => letter.toUpperCase()))
      }
    }
    const titleProbe = document.createElement('span')
    titleProbe.className = 'console-module-title'
    rootAppend(titleProbe)
    const reference = getComputedStyle(titleProbe)
    const titleFont = [reference.fontFamily, reference.fontWeight, reference.fontSize, reference.lineHeight].join('|')
    if (reference.fontWeight !== '300' || reference.fontSize !== '20px') issues.moduleTitles.push('Expected the Console title token (300 at 20px)')
    titleProbe.remove()

    function rootAppend(element: Element) { scope.appendChild(element) }
    for (const element of [scope, ...scope.querySelectorAll('*')]) {
      if (!visible(element)) continue
      const style = getComputedStyle(element)
      checkControlContrast(element, style)
      if (!element.closest(recordLabel)) {
        for (const attribute of ['aria-label', 'aria-description', 'placeholder', 'title']) {
          const value = element.getAttribute(attribute)
          if (value) checkSpelling(value)
        }
      }
      if (element.matches(designLabel) && !element.closest(recordLabel)) {
        const text = description(element)
        const words = text.replace(properNouns, '')
          .replace(/\b(?:(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,\s*)?\d{1,2} (?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?: \d{4})?\b/gi, '')
          .match(/[A-Za-z][A-Za-z'-]*/g) ?? []
        const principal = words.filter(word => !/^(?:and|to|the|of|for|in|or|a|by|on|with|vs)$/i.test(word) && !allowedAcronyms.has(word))
        checked.labels++
        const uppercase = principal.length > 0 && principal.every(word => /^[A-Z]{2,}$/.test(word))
        const titleCase = principal.length >= 2 && principal.every(word => /^[A-Z][a-z]+$/.test(word))
        if (uppercase || titleCase) issues.casing.push(text)
      }
      if (element.matches('[data-module-title], .console-module > header h2')) {
        checked.moduleTitles++
        if ([style.fontFamily, style.fontWeight, style.fontSize, style.lineHeight].join('|') !== titleFont) {
          issues.moduleTitles.push(description(element))
        }
      }
      if (element.matches('select, textarea, input:not([type="checkbox"],[type="radio"],[type="range"],[type="hidden"],[type="file"]), [data-control-kind="chip"]')) {
        checked.controls++
        if (style.getPropertyValue('--console-control-variant').trim() !== 'console' || !parseFloat(style.borderRadius)) {
          issues.controls.push(description(element))
        }
      }
      if (element.matches('select') && (!element.classList.contains('native-select') || style.appearance !== 'none')) {
        issues.controls.push(`Native select: ${description(element)}`)
      }
      if (element.matches('input:is([type="checkbox"], [type="radio"], [type="range"]), progress')) {
        checked.accentControls++
        // Forced colours deliberately substitute the user's system accent.
        if (!forcedColours && style.accentColor === 'auto') issues.defaultAccents.push(description(element))
      }
      if (element.matches(':focus')) {
        checked.focusedElements++
        if (style.outlineStyle === 'auto' && parseFloat(style.outlineWidth) > 0) {
          issues.defaultOutlines.push(description(element))
        }
      }
      if (element.matches(':focus-visible') && element.matches(keyTarget)
        && !element.matches('h1,h2,h3,h4,h5,h6')) {
        checked.focusRings++
        if (!hasFocusRing(element, style)) issues.focusRings.push(description(element))
      }
      if ([style.color, style.backgroundColor, style.borderTopColor, style.outlineColor, style.fill, style.stroke].some(color => classicAccent.test(color))) {
        issues.accents.push(description(element))
      }
      const textNodes = [...element.childNodes].filter(node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())
      if (textNodes.length && !element.closest('.sr-only')) checkSignedColour(textNodes.map(node => node.textContent).join(''), style.color)
      for (const node of textNodes) {
        const value = node.textContent!
        checked.textNodes++
        const match = value.match(date)
        if (match) issues.dates.push(match[0])
        if (!element.closest(recordLabel)) {
          if (!element.closest('kbd')) checkRenderedCase(value, style)
          if (element.closest(emptyState) && /^\p{Ll}/u.test(value.trim())) issues.casing.push(value.trim())
          checkSpelling(value)
        }
      }
      if (element.matches(`${designLabel}, [data-label]`) && !element.closest(recordLabel)) {
        for (const side of ['::before', '::after']) {
          const pseudo = getComputedStyle(element, side)
          if (pseudo.display === 'none' || pseudo.visibility !== 'visible') continue
          const content = pseudo.content.match(/^"(.*)"$/)?.[1]
          if (content) {
            checkRenderedCase(content, pseudo)
            checkSpelling(content)
            checkSignedColour(content, pseudo.color)
          }
        }
      }
    }
    return { checked, issues: Object.fromEntries(Object.entries(issues).map(([key, values]) => [key, [...new Set(values)]])) }
  })
}

export async function auditConsoleChrome(root: Locator, state: string) {
  const findings = await collectConsoleChrome(root)
  await test.info().attach(`Console leftovers – ${state}`, { body: JSON.stringify(findings, null, 2), contentType: 'application/json' })
  console.log(`${state} leftovers ${JSON.stringify(findings)}`)
  expect.soft(findings.issues, state).toEqual({ casing: [], moduleTitles: [], accents: [], controls: [],
    defaultAccents: [], defaultOutlines: [], focusRings: [], controlContrast: [], dates: [], spelling: [], unsignedColour: [] })
}
