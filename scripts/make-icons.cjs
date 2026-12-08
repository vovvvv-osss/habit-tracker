// Рисует PNG-иконки приложения из public/favicon.svg (нужен Playwright).
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const pub = path.join(__dirname, '..', 'public')
const svg = fs.readFileSync(path.join(pub, 'favicon.svg'), 'utf8')
// Для iOS и maskable — квадрат без скруглений: система скругляет сама
const square = svg.replace('rx="112"', 'rx="0"')
const maskable = square.replace('<circle', '<g transform="translate(256 256) scale(.8) translate(-256 -256)"><circle').replace('</svg>', '</g></svg>')

const jobs = [
  ['pwa-192.png', 192, svg],
  ['pwa-512.png', 512, svg],
  ['pwa-512-maskable.png', 512, maskable],
  ['apple-touch-icon.png', 180, square],
]

;(async () => {
  const browser = await chromium.launch()
  for (const [name, size, src] of jobs) {
    const page = await browser.newPage({ viewport: { width: size, height: size } })
    await page.setContent(`<html><body style="margin:0">${src.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`)
    await page.screenshot({ path: path.join(pub, name), omitBackground: true })
    await page.close()
    console.log('✓', name)
  }
  await browser.close()
})()
