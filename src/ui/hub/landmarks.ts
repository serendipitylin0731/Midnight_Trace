// Local units are shared with the riverside skyline. The origin is the
// foot of each landmark on the quay. No backdrop or water is baked in.
type Ink = string | CanvasGradient
const tau = Math.PI * 2

export function drawLandmark(c: CanvasRenderingContext2D, city: string, day: boolean) {
  const dark = day ? '#274766' : '#162241'
  const sun = day ? '#fffad9' : '#ffdf95'
  const edge = day ? '#c5f6ff' : '#99dbff'
  const amber = '#ffad52'
  c.save()
  c.lineJoin = 'round'
  function line(paint: Ink, width: number, ...coords: number[]) {
    c.beginPath()
    for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
    c.strokeStyle = paint
    c.lineWidth = width
    c.stroke()
  }
  function polygon(...coords: number[]) {
    const p = new Path2D()
    for (let i = 0; i < coords.length; i += 2) p.lineTo(coords[i], coords[i + 1])
    p.closePath()
    return p
  }
  function fill(path: Path2D, paint: Ink, stroke?: Ink, weight = 0.5) {
    c.fillStyle = paint
    c.fill(path)
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = weight
      c.stroke(path)
    }
  }
  function rect(color: Ink, x: number, y: number, w: number, h: number) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function oval(color: Ink, x: number, y: number, rx: number, ry: number, stroke?: Ink, weight = 0.5) {
    const p = new Path2D()
    p.ellipse(x, y, rx, ry, 0, 0, tau)
    fill(p, color, stroke, weight)
  }
  function grad(x: number, y: number, u: number, v: number, ...colors: string[]) {
    const g = c.createLinearGradient(x, y, u, v)
    colors.forEach((a, i) => g.addColorStop(i / (colors.length - 1), a))
    return g
  }
  const metal = (a: number, b: number) => grad(a, 0, b, 0, dark, '#52769e', '#b3d4ea', '#496382', dark)
  const gilt = (a: number, b: number) =>
    grad(a, 0, b, 0, '#7d3656', '#e99057', '#fffbd8', '#ffb347', '#a64540')
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, '#fffed9')
    g.addColorStop(0.13, color)
    g.addColorStop(0.37, color + '44')
    g.addColorStop(1, color + '00')
    rect(g, x - r, y - r, r * 2, r * 2)
  }
  function within(shape: Path2D, detail: () => void) {
    c.save()
    c.clip(shape)
    detail()
    c.restore()
  }
  function spire(x: number, foot: number, h: number) {
    const y = foot - h
    fill(
      polygon(x - 1.5, foot, x - 0.27, y, x + 0.24, y, x + 1.35, foot),
      metal(x - 1.4, x + 1.4),
      edge,
      0.27,
    )
    for (let i = 1; i <= 4; i++) {
      const w = 0.35 + i * 0.23
      rect(i % 2 ? sun : '#ef515c', x - w, y + (h * i) / 5, w * 2, 0.74)
    }
    glow(x, y, 2.8, '#ff445e')
  }

  // Stepped glass curtain walls with distant lit and unlit offices. The
  // window pattern is stable through a canvas resize or return to the city.
  function facade(shape: Path2D, left: number, right: number, height: number, accent: string, glass?: Ink) {
    const width = right - left
    const corner = left + width * 0.63
    const body =
      glass ?? grad(left, -height, corner, 0, day ? '#a2deea' : '#494074', '#346296', '#274776', dark)
    fill(shape, body, dark, 0.85)
    within(shape, () => {
      rect('#070f35a8', corner, -height, width, height)
      fill(polygon(left, -height, right, -height, right, -height * 0.62, left, -height * 0.27), '#92dfff29')
      for (let i = 0; i < height / 2; i++) {
        const y = -height + 2 * i
        rect('#07153966', left, y, width, 0.53)
        for (let j = 0; j < width / 1.92; j++) {
          const u = (j * 47 + i * 163 + i * j * 13) % 41
          if (u > 21) continue
          rect(
            [accent + 'bb', '#fff0bdad', '#cceaff6e', '#5cbcf378'][u % 4],
            left + 1.92 * j,
            y + 0.68,
            1.39,
            0.8,
          )
        }
      }
      for (let x = left + 1.6; x < right; x += 3.83) rect('#c1eeff55', x, -height, 0.26, height)
      rect(accent, corner - 0.4, -height, 0.6, height)
      rect('#eefaff66', right - 1, -height, 0.8, height)
    })
    c.lineWidth = 0.42
    c.strokeStyle = accent
    c.stroke(shape)
  }
  function tower(x: number, w: number, h: number, tint: string) {
    const shape = polygon(x, 0, x, -h + 3, x + w * 0.68, -h, x + w, -h + 1, x + w, 0)
    facade(shape, x, x + w, h, tint)
    line(sun, 0.59, x, -h + 4, x + w * 0.68, -h + 1, x + w, -h + 2)
    glow(x + w * 0.68, -h, 1.9, tint)
  }
  function canton() {
    const weave = new Path2D('M-6 0 Q6 -48 -1 -78 L-1 -86 Q5 -89 11 -86 L11 -78 Q4 -48 16 0Z')
    const rainbow = grad(
      0,
      -87,
      0,
      0,
      '#ff925f',
      '#fc387d',
      '#ff8be1',
      '#9b6bff',
      '#4ca7ff',
      '#70ffeb',
      '#e9de62',
      '#fd444f',
    )
    spire(5, -85, 26)
    fill(weave, rainbow, dark, 0.8)
    within(weave, () => {
      rect(grad(-5, 0, 17, 0, '#0c103a33', '#fff0', '#0c123088'), -6, -87, 23, 88)
      for (let i = -6; i < 17; i += 1.55) {
        line('#ffffffb5', 0.33, i, 0, 9 - (i + 6) * 0.46, -86)
        line('#471248aa', 0.33, 10 - i, 0, 1 + (i + 6) * 0.46, -86)
      }
      for (let i = 0; i < 85; i += 2.9) line('#fffeef99', 0.43, -7, -i, 17, -i)
    })
    for (let i = 0; i < 4; i++) {
      oval(dark, 5, -85 + i * 2, 7, 0.87)
      oval(i === 1 ? sun : '#ff7f9f', 5, -85.5 + i * 2, 6.9, 0.62)
    }
    for (const y of [-86, -63, -49, -22, -8])
      glow(y === -86 ? -1 : 6, y, 2.6, y < -49 ? '#ff72e1' : '#a1fcff')
  }
  function towers() {
    switch (city) {
      case 'shenzhen': {
        const shell = new Path2D('M-10 0 Q-12 -85 6 -108 Q22 -87 21 0Z')
        facade(
          shell,
          -10,
          21,
          108,
          edge,
          grad(-10, 0, 21, 0, '#194769', '#3cacc3', '#d9f5e8', '#276891', '#12355a'),
        )
        for (let j = -3; j <= 3; j++) {
          const rib = new Path2D()
          rib.moveTo(6 + j * 4.85, 0)
          rib.quadraticCurveTo(6 + j * 5.14, -79, 6, -107)
          c.strokeStyle = j % 2 ? dark : edge
          c.lineWidth = 0.64
          c.stroke(rib)
        }
        for (let j = 0; j < 4; j++) rect(sun, -4, -23 + j * 1.75, 18, 0.83)
        glow(6, -106, 3.5, sun)
        break
      }
      case 'chengdu': {
        for (const k of [-1, 1]) {
          c.save()
          c.translate(4, 0)
          c.scale(k, 1)
          const shape = polygon(5, 0, 5, -87, 19, -95, 26, -88, 26, 0)
          facade(
            shape,
            5,
            26,
            95,
            '#ffb979',
            grad(4, -98, 24, 0, '#562c61', '#ec586f', '#ff8c38', '#653369', dark),
          )
          line('#ffc989', 1, 6, -2, 6, -86, 18.8, -94, 25, -87, 25, -2)
          for (let i = 0; i < 6; i++)
            line('#fff2baa8', 0.45, 7 + i * 2, -86 - i, 7 + i * 2, -56, 18, -15 + i * 2)
          for (const y of [-80, -40, -35]) glow(6, y, 3, amber)
          c.restore()
        }
        fill(polygon(-6, 0, -6, -15, 13, -21, 13, 0), dark, sun)
        for (let i = 0; i < 4; i++) line(amber, 0.68, -6, -15 + 3 * i, 13, -21 + 3 * i)
        break
      }
      case 'chongqing': {
        for (let i = 0; i < 6; i++) {
          const x = -39 + i * 14.2,
            h = [66, 77, 91, 97, 83, 64][i]
          const b = new Path2D(`M${x} 0 q6 ${-h * 0.6} 1 ${-h} l10 -3 q5 ${h * 0.55} 1 ${h + 3} Z`)
          facade(b, x, x + 14, h + 3, '#87bcee')
          line(sun, 0.85, x + 1, -h, x + 11, -h - 3)
        }
        fill(new Path2D('M-42 -63Q2 -70 46 -62L46 -54Q3 -62 -42 -55Z'), metal(-42, 46), sun, 0.9)
        for (let i = -40; i <= 44; i += 2.5) {
          const y = -67 + i * i * 0.0024
          rect(i % 2 ? dark : '#94dfff', i, y + 1, 1.6, 4.2)
          if (i % 10 === 0) glow(i, y, 0.96, amber)
        }
        // The terraced retail decks climb over the river road.
        const podium = new Path2D(
          'M-47 0L-47 -9L-36 -13L-32 -21L-19 -20L-14 -28L10 -22L20 -26L28 -19L47 -12V0Z',
        )
        facade(podium, -47, 47, 28, '#eab47a', grad(0, -29, 0, 0, '#8a4146', '#7d3d59', dark))
        within(podium, () => {
          for (let i = 0; i < 5; i++) {
            const y = -4 - i * 5.3
            const strip = new Path2D(`M-48 ${y} Q-19 ${y - 6} 3 ${y} Q25 ${y + 5} 48 ${y - 2}`)
            c.lineWidth = 1.6
            c.strokeStyle = '#f28450'
            c.stroke(strip)
            c.lineWidth = 0.46
            c.strokeStyle = sun
            c.stroke(strip)
          }
        })
        break
      }
      case 'nanjing': {
        spire(10, -86, 24)
        const block = polygon(-10, 0, -10, -65, -5, -65, -5, -82, 12, -92, 17, -87, 17, -10, 24, -10, 24, 0)
        facade(
          block,
          -10,
          18,
          92,
          '#add1ff',
          grad(-7, -89, 11, -5, '#693e85', '#9b5179', '#34346e', '#23255a'),
        )
        line('#f2e2ff', 0.65, 12, -92, 12, -29, 17, -25)
        tower(-18, 15, 54, '#9e97ff')
        tower(11, 11, 37, '#ffa26e')
        break
      }
      case 'zhengzhou': {
        const drum = new Path2D('M-10 0 Q-5 -20 -11 -51 Q-17 -74 2 -102 Q24 -91 20 -55 Q13 -20 20 0Z')
        fill(drum, grad(-11, 0, 19, 0, '#542c45', '#b06631', '#ee9950', '#ffde73', '#562c58'), dark)
        within(drum, () => {
          for (let i = 0; i < 47; i++) {
            const y = -i * 2.27
            const rim = new Path2D(`M-14 ${y} Q4 ${y + 4.8} 22 ${y - 2.7}`)
            c.lineWidth = 1.74
            c.strokeStyle = '#712e37'
            c.stroke(rim)
            c.lineWidth = 0.89
            c.strokeStyle = i % 5 ? sun : '#ffab46'
            c.stroke(rim)
          }
          rect('#fffdd451', 5, -105, 2, 105)
          rect('#fffdd443', 9, -105, 1, 105)
        })
        glow(2, -101, 3, sun)
        break
      }
      case 'suzhou': {
        const gate = new Path2D(
          'M-30 0 Q-32 -77 -18 -94 Q-9 -90 5 -95 Q19 -100 29 -95 Q43 -61 36 0H18 Q19 -73 4 -73 Q-10 -73 -12 0Z',
        )
        facade(gate, -30, 37, 100, '#8cdbff')
        const rim = new Path2D('M-14 0Q-12 -76 4 -76Q21 -76 20 0M-18 -94Q-8 -90 5 -95Q19 -100 29 -95')
        c.lineWidth = 0.98
        c.strokeStyle = '#cbf5ff'
        c.stroke(rim)
        for (let i = 0; i < 4; i++) {
          line('#c4daff95', 0.46, -23 + i * 1.8, -1, -18 + i * 2, -82)
          line('#c4daff95', 0.46, 31 - i * 1.8, -1, 26 - i * 2, -86)
        }
        glow(15, -97, 3, edge)
        break
      }
    }
  }
  // Tile ridges, a shaded bracket set and a lit gallery make each level
  // read as a projecting roof, including the foreshortened side facets.
  function eave(y: number, w: number, h: number, top: number, tile: string, rim: string, curl: number) {
    const shape = new Path2D(
      `M${-top} ${y - h} Q${-w * 0.66} ${y + 1} ${-w} ${y - curl} Q${-w * 0.74} ${y + 4} 0 ${y + 3} Q${w * 0.74} ${y + 4} ${w} ${y - curl} Q${w * 0.66} ${y + 1} ${top} ${y - h}Z`,
    )
    fill(shape, grad(0, y - h, 0, y + 3, tile, dark, '#402e48'), rim, 0.6)
    within(shape, () => {
      for (let i = -1; i <= 1; i += 0.065) {
        const u = i * w
        line('#f5eba34d', 0.31, i * top, y - h, u, y + 3)
      }
      for (const s of [-1, 1]) {
        const bend = new Path2D(
          `M${s * top} ${y - h} Q${s * 0.35 * w} ${y - 4} ${s * 0.59 * w} ${y - 2} Q${s * 0.68 * w} ${y} ${s * 0.74 * w} ${y - 2}`,
        )
        c.strokeStyle = rim
        c.lineWidth = 0.75
        c.stroke(bend)
      }
    })
    line(rim, 0.68, -w, y - curl, -w * 0.6, y + 1.1, 0, y + 1.9, w * 0.6, y + 1.1, w, y - curl)
    for (let i = -w * 0.72; i < w * 0.73; i += 1.35) rect(rim, i, y + 1.63 - Math.abs(i / w), 0.47, 0.49)
    for (const k of [-1, 1]) {
      line(rim, 0.6, w * k, y - curl, w * k * 1.03, y - curl - 1.5)
      oval(rim, w * k * 1.03, y - curl - 1.8, 0.36, 0.47)
      if (!day) glow(k * w, y - curl, 2.3, '#ffb03f')
    }
  }
  function gallery(floor: number, w: number, h: number, wood: string, lit: string) {
    const b = w * 0.69
    rect(grad(-b, 0, b, 0, dark, wood, '#8d3a37', wood, dark), -b, floor - h, b * 2, h)
    for (let i = -3; i <= 3; i++) {
      const x = i * b * 0.28,
        ww = b * 0.187
      rect(dark, x - ww * 0.58, floor - h + 0.5, ww * 1.16, h - 1.1)
      rect(
        grad(0, floor - h, 0, floor, wood, lit, '#d95c34'),
        x - ww * 0.44,
        floor - h + 1.2,
        ww * 0.88,
        h - 2.6,
      )
      rect('#43304c', x - 0.15, floor - h + 0.5, 0.29, h - 0.6)
      line('#6f3647', 0.32, x - ww * 0.5, floor - h * 0.5, x + ww * 0.5, floor - h * 0.5)
      rect('#ffda86', x - ww * 0.84, floor - h, 0.37, h)
    }
    rect(dark, -b, floor - h, b * 2, 1.4)
    rect(wood, -w * 0.8, floor - 2, w * 1.6, 2.3)
    for (let i = -w * 0.78; i < w * 0.8; i += 2.3) rect(sun, i, floor - 2.6, 0.48, 2.6)
    rect(lit, -w * 0.82, floor - 2, w * 1.64, 0.47)
    rect(sun, -w * 0.77, floor, w * 1.54, 0.46)
    for (const k of [-1, 1]) {
      oval('#f84c29', k * w * 0.73, floor - h * 0.57, 0.85, 1.46, amber, 0.23)
      if (!day) glow(k * w * 0.73, floor - h * 0.57, 2.1, '#ff6c22')
    }
  }
  function rampart(h: number, w: number) {
    const cap = '#ffcb76'
    fill(
      polygon(-w, 0, -w + 3, -h, w - 3, -h, w, 0),
      grad(-w, 0, w, 0, dark, '#5e4159', '#a4584f', '#5a3650', dark),
      cap,
      0.46,
    )
    rect(cap, -w + 1.5, -h, 2 * w - 3, 1)
    for (let i = 0; i < h / 2; i++) rect('#0d204738', -w + 3, -2 * i, 2 * w - 6, 0.46)
    for (let i = -w + 4; i < w - 3; i += 3.4) {
      rect(dark, i, -h - 2.4, 2.1, 2.4)
      rect(cap, i, -h - 2.4, 2.1, 0.69)
    }
    for (const x of [-w * 0.54, 0, w * 0.54]) {
      const a = x === 0 ? h * 0.34 : h * 0.2
      const arch = new Path2D()
      arch.moveTo(x - a, 0)
      arch.lineTo(x - a, -h * 0.4)
      arch.arc(x, -h * 0.4, a, Math.PI, tau)
      arch.lineTo(x + a, 0)
      fill(arch, dark, cap, 0.65)
      if (!day) glow(x, -h * 0.34 - a, 2.4, '#ffc759')
    }
  }
  function pavilion() {
    const snow = city === 'beijing'
    const tiled = city === 'xian'
    const lake = city === 'hangzhou'
    const tiles = snow ? '#346cba' : tiled ? '#267973' : lake ? '#477e85' : '#425391'
    const rim = snow ? '#fffafa' : day ? '#eea04e' : '#ffdc81'
    const colors = day ? '#e5c989' : '#ffc664'
    if (city === 'qingdao') {
      rect('#445171', -54, -7, 104, 3)
      for (let i = -52; i < 50; i += 8) rect('#484064', i, -5, 3, 5)
      line('#ffd18a', 0.6, -54, -10, 50, -10)
      for (let i = -54; i <= 50; i += 2.5) rect('#bd5353', i, -11, 0.56, 4)
      rect('#77493c', -26, -15, 52, 14)
      gallery(-15, 31, 17, '#b7323f', colors)
      eave(-35, 38, 8, 14, '#df6849', '#ffbe66', 4)
      gallery(-41, 24, 10, '#b74234', colors)
      eave(-53, 28, 19, 1, '#d55744', '#ffd790', 4)
      oval(amber, 0, -74, 1.1, 2.4, sun, 0.48)
      return
    }
    if (snow) {
      for (let i = 0; i < 3; i++) {
        const w = 49 - i * 6,
          y = -7 * i
        fill(
          polygon(-w, y, -w + 4, y - 6, w - 4, y - 6, w, y),
          grad(-w, 0, w, 0, '#4b6487', '#b5bbda', '#577491'),
          rim,
          0.84,
        )
        for (let j = -w + 4; j < w - 4; j += 4.6) rect(rim, j, y - 7, 0.9, 5.8)
        rect('#e9f7ff', -w + 3, y - 7, w * 2 - 6, 0.92)
      }
      fill(polygon(-10, 0, -6, -21, 6, -21, 10, 0), '#6882a6')
      for (let i = 0; i < 13; i++) rect('#ffffff', -10 + i * 0.31, -i * 1.65, 20 - i * 0.62, 0.77)
      gallery(-21, 34, 18, '#bc4038', sun)
      for (let i = 0; i < 3; i++) {
        const y = -40 - i * 18,
          w = 40 - i * 7
        if (i < 2) rect('#6e283e', -w * 0.52, y - 20, w * 1.04, 11)
        eave(y, w, i === 2 ? 19 : 14, i === 2 ? 0.8 : w * 0.44, tiles, rim, 1)
      }
      oval(sun, 0, -97, 1.85, 2.7, amber)
      oval(amber, 0, -100, 0.54, 1.46)
      return
    }
    if (tiled || city === 'nanchang') {
      const h = tiled ? 20 : 13
      rampart(h, 49)
      const count = tiled ? 3 : 5
      const gap = tiled ? 18 : 14
      for (let i = 0; i < count; i++) {
        const w = 41 - i * (tiled ? 6 : 4.8)
        const y = -h - i * gap
        gallery(y, w, gap - 2, tiled ? '#a53b33' : '#963438', colors)
        eave(
          y - gap,
          w,
          i === count - 1 ? 14 : 7,
          i === count - 1 ? w * 0.45 : w * 0.49,
          tiles,
          rim,
          tiled ? 3.2 : 5.3,
        )
      }
      const y = -h - count * gap - 14
      line(rim, 1.6, -15, y - 2, -14, y, 14, y, 15, y - 2)
      for (let i = -12; i <= 12; i += 4) rect(rim, i, y - 1.9, 0.66, 2)
      oval(sun, 0, y - 2, 1.25, 2.7, amber, 0.4)
      rect('#184453', -5, -h - gap + 3, 10, 3)
      for (let i = -3; i < 4; i += 3) rect('#edb948', i, -h - gap + 3.5, 1.5, 2)
      return
    }
    const crane = city === 'wuhan'
    const n = crane ? 5 : lake ? 5 : 7
    const h = crane ? 15 : lake ? 14 : 11.5
    rampart(8, crane ? 43 : 34)
    for (let i = 0; i < n; i++) {
      const w = crane ? [37, 27, 24, 23, 27][i] : lake ? 28 - i * 2.5 : 25 - i * 2.55
      const y = -8 - i * h
      gallery(y, w, h - 1.5, lake ? '#905442' : '#a44236', colors)
      eave(
        y - h,
        w,
        i === n - 1 ? 11 : 6.5,
        i === n - 1 ? (crane ? 9 : 1) : w * 0.53,
        crane ? '#efa453' : tiles,
        rim,
        crane ? 5 : 2.4,
      )
    }
    const top = -19 - n * h
    if (crane) line(sun, 1.2, -11, top - 2, -9, top, 9, top, 11, top - 2)
    fill(polygon(-0.63, top, 0, top - (crane ? 5 : 13), 0.63, top), rim, sun, 0.2)
    if (!crane) for (let i = 0; i < 6; i++) oval(amber, 0, top - 1.4 * i, 1.7 - i * 0.19, 0.6)
  }
  function bridge() {
    for (let i = -46; i <= 48; i += 23)
      fill(polygon(i - 2, 0, i - 1, -10, i + 5, -10, i + 3, 0), dark, edge, 0.27)
    rect(dark, -55, -12, 110, 5)
    rect(sun, -55, -11, 110, 0.76)
    for (let i = -53; i <= 54; i += 3) rect('#ffd581', i, -9.3, 1.05, 0.58)
    for (let i = -52; i < 56; i += 16) glow(i, -12, 2, amber)
  }
  function wheel() {
    c.save()
    c.translate(3, -56)
    for (let i = 0; i < 36; i++) {
      c.rotate(tau / 36)
      line('#ffcaadbd', 0.3, 0, 0, -3, -39, 3, -40, 0, 0)
      line('#e02b66', 0.62, -3.2, -40, 3, -37)
    }
    for (const r of [37.7, 40.7]) {
      oval('transparent', 0, 0, r, r, '#9a2b5a', 2.6)
      oval('transparent', 0, 0, r, r, '#ff967a', 1.64)
      oval('transparent', 0, 0, r, r, '#fff5b7', 0.64)
    }
    for (let i = 0; i < 36; i++) {
      const a = (i * tau) / 36
      const x = Math.cos(a) * 42,
        y = Math.sin(a) * 42
      rect('#832954', x - 1.6, y - 0.9, 3.2, 2.32)
      rect(i % 2 ? sun : edge, x - 1.14, y - 0.55, 2.28, 1)
      glow(x, y, 2.37, i % 3 ? '#ff6170' : '#ffda6f')
    }
    for (const side of [-1, 1]) {
      line('#702e5f', 3.9, 0, 0, side * 30, 45)
      line('#ff6a4f', 2.9, 0, 0, side * 30, 45)
      line(sun, 1.1, 0, 0, side * 30, 45)
      line(sun, 1.2, 0, 0, side * 36, 45)
    }
    oval(dark, 0, 0, 4, 4, sun, 1)
    glow(0, 0, 6, '#ff6552')
    c.restore()
    bridge()
  }
  function harp() {
    // Sample the same arch as the anchorage of each stay cable.
    const arch = new Path2D('M-39 -10 Q43 -136 38 -87 Q32 -44 -14 -10 C21 -54 49 -133 -34 -10 Z')
    fill(arch, grad(-33, 0, 42, -70, '#435486', '#b4dfff', '#fffdfd'), sun, 0.75)
    for (let i = 0; i < 19; i++) {
      const u = (i + 1) / 26
      const x = -39 * (1 - u) ** 2 + 86 * (1 - u) * u + 38 * u * u
      const y = -10 * (1 - u) ** 2 - 272 * (1 - u) * u - 87 * u * u
      line('#cef2ffbb', 0.43, x, y, -19 + i * 3.4, -10)
      if (i % 4 === 1) glow(x, y, 1.55, '#7ee8ff')
    }
    line(sun, 0.92, 38, -89, 48, -10)
    glow(38, -89, 3, edge)
    bridge()
  }
  function clock() {
    for (let i = -4; i <= 4; i++) {
      const x = i * 10
      rect('#814853', x - 5, -26, 10, 26)
      rect('#ffd696', x - 5, -26, 0.97, 26)
      fill(polygon(x - 6, -26, x - 3, -32, x + 4, -32, x + 6, -26), dark, sun)
      for (let j = 0; j < 2; j++) {
        const y = -19 + 12 * j
        oval(sun, x, y, 2.5, 3.5)
        rect('#ffae5b', x - 2.5, y, 5, 4)
        rect(dark, x - 0.28, y - 3.5, 0.56, 7.5)
        rect(dark, x - 2.5, y, 5, 0.6)
      }
    }
    const brick = gilt(-14, 17)
    rect(brick, -13, -63, 32, 63)
    rect('#54283f', -13, -63, 6, 63)
    for (let i = 0; i < 31; i++) rect('#70293488', -13, -i * 2, 32, 0.46)
    for (let i = -1; i < 2; i++) {
      const x = i * 7 + 6
      rect('#532c42', x - 2.36, -37, 4.72, 34)
      rect('#feaf6f', x - 1.5, -36, 3, 32)
      for (let y = -33; y < 0; y += 2.3) rect('#3f2743', x - 2, y, 4, 0.55)
    }
    for (const y of [-67, -64, -42, -39, -7]) {
      rect(brick, -14.5, y, 35, 2.6)
      rect(sun, -14.5, y, 35, 0.72)
    }
    oval(dark, 6, -53, 9.5, 9.5, sun, 0.52)
    oval('#fff2c3', 6, -53, 8, 8)
    c.save()
    c.translate(6, -53)
    for (let i = 0; i < 12; i++) {
      c.rotate(tau / 12)
      rect(dark, -0.38, -7, 0.76, 1.52)
    }
    line(dark, 1.2, -4, -3, 0, 0, 4, -5)
    c.restore()
    fill(polygon(-15, -67, 1, -97, 21, -67), metal(-15, 22), sun, 0.64)
    fill(polygon(-15, -67, 1, -97, -6, -67), dark, sun, 0.57)
    for (let i = -5; i <= 19; i += 5) line('#ffb955', 0.33, 1, -97, i, -67)
    spire(1, -97, 9)
  }
  function artsCentre() {
    for (const [x, w, h, t] of [
      [5, 18, 89, 1],
      [13, 22, 72, 0.69],
      [-27, 20, 70, 1.73],
      [-39, 15, 38, 1.75],
      [30, 23, 40, 0.45],
    ]) {
      const roof = new Path2D()
      const tilt = (1 - t) * w
      roof.moveTo(x - w, -4)
      roof.bezierCurveTo(x - w, -h * 0.52, x + tilt - w * 0.67, -h, x + tilt, -h)
      roof.bezierCurveTo(x + tilt + w * 0.52, -h * 0.9, x + w, -h * 0.53, x + w, -4)
      roof.lineTo(x, -14)
      roof.closePath()
      fill(roof, grad(x - w, 0, x + w, 0, '#576285', '#99b9d3', '#fffad2', '#d8eff1', '#92bace'), sun, 0.83)
      within(roof, () => {
        for (let j = -10; j <= 10; j++) {
          const s = j * w * 0.115
          const rib = new Path2D()
          rib.moveTo(x + s, -4)
          rib.quadraticCurveTo(x + s * 0.76, -h * 0.62, x + tilt + s * 0.36, -h)
          c.strokeStyle = j % 3 ? '#55588686' : '#fffaf0'
          c.lineWidth = j % 3 ? 0.45 : 0.92
          c.stroke(rib)
        }
        for (let i = -h; i < 0; i += 3) line('#ffffff7a', 0.35, x - w, i - 5, x + w, i + 4)
      })
      fill(polygon(x - w, -4, x, -15, x + w, -4, x + w, 0, x - w, 0), dark, amber, 0.6)
      for (let i = -w + 2; i < w; i += 2.5) rect(sun, x + i, -2, 1.5, -10 * (1 - Math.abs(i / w)))
    }
  }
  function concertHall() {
    const wave = new Path2D('M-51 -7 Q-44 -59 -16 -67 Q16 -80 47 -15Q30 -30 -8 -21 Q-30 -17 -51 -7 Z')
    const canopy = new Path2D('M-24 -7 Q30 -97 52 -6Q13 -33 -24 -7 Z')
    fill(polygon(-48, 0, -48, -12, 10, -44, 47, -15, 47, 0), dark)
    for (let i = -45; i < 47; i += 2.7)
      rect(i % 2 > 0 ? '#bee7ff' : amber, i, -3, 1.35, -8 - 20 * (1 - Math.abs(i / 47)))
    for (const [j, p] of [wave, canopy].entries()) {
      const glint = grad(0, j ? -47 : -69, 0, -12, '#f8feff', '#fff0ae', '#6aadd4', '#29456d')
      fill(p, glint, day ? '#f6f9ff' : sun, 1.6)
      within(p, () => {
        for (let n = -76; n < 78; n += 4.9) {
          line('#15689ea3', 0.42, n, -4, n - 30, -77)
          line('#dbfcff', 0.58, n, -4, n + 35, -77)
        }
        for (let i = -68; i < 0; i += 5) line('#01326062', 0.5, -50, i + 14, 52, i - 7)
      })
    }
    line(sun, 0.8, -49, -3, 46, -3)
  }
  if (city === 'guangzhou') canton()
  else if (city === 'shijiazhuang') clock()
  else if (city === 'tianjin') wheel()
  else if (city === 'ningbo') harp()
  else if (city === 'nanning') artsCentre()
  else if (city === 'xuzhou') concertHall()
  else if (city === 'changsha') {
    tower(-22, 16, 74, '#87e9cb')
    tower(-5, 24, 97, '#e889fd')
    tower(14, 12, 61, '#99cafa')
    for (let i = -46; i <= 46; i += 3) {
      line('#ffc57e', 0.55, i, -10, i, -39 + i * i * 0.013)
    }
    const arch = new Path2D('M-49 -10Q0 -68 49 -10')
    for (const [color, width] of [
      ['#fc4671', 3],
      [sun, 1],
    ] as const) {
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke(arch)
    }
    bridge()
  } else if (['xian', 'wuhan', 'wuxi', 'beijing', 'qingdao', 'hangzhou', 'nanchang'].includes(city))
    pavilion()
  else towers()
  c.restore()
}
