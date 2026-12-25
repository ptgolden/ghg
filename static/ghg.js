const TICK_MS = 100
    , NUM_FLASHES = 3
    , FLASH_TICKS = 2 // How long each flash stays on, and then off

// Repeated flakes are picked more often. (\uFE0E keeps the snowflake from being an emoji)
const FLAKES = ['·', '·', '·', '•', '•', '●', '❄\uFE0E']

// From back to front
//   size: font size, in pixels
//   speed: how fast flakes fall, in pixels per second
//   density: average number of flakes in each size x size square
//   zIndex: -1 is behind the text, 1 is in front of it
const LAYERS = [
  { size: 7, speed: 23, density: 0.067, zIndex: -1 },
  { size: 10, speed: 50, density: 0.083, zIndex: -1 },
  { size: 18, speed: 90, density: 0.033, zIndex: 1 },
]

const LIGHTS_ACROSS = 12 // Lights along the top and bottom of the sign
    , LIGHTS_DOWN = 6 // Lights along each side

const SWAY = 1.5 // How far flakes drift to either side, relative to its size
    , SWAY_MS = 3000 // Time to drift from one side to the other

const PILE_COLUMN = 40 // Width between the points on top of the pile, in pixels
    , PILE_GRAIN = 1 // How much each landing flake adds to a column, in pixels
    , PILE_CHANCE = 0.75 // Highest chance of a flake landing on a column every tick
    , PILE_SETTLE = 0.07 // How much the pile evens out every tick, from 0 to 1

// Wrap each letter of an element in its own span, and return the spans
function splitLetters(el) {
  const letters = Array.from(el.textContent.trim()).map(letter => {
    const span = document.createElement('span')

    span.textContent = letter

    return span
  })

  el.replaceChildren(...letters)

  return letters
}

class Chase {
  constructor(letters) {
    // One entry per tick: the letter that's red, or null if none are
    this.frames = letters.slice(0, -1)
    this.i = 0

    const last = letters[letters.length - 1]

    for (let i = 0; i < NUM_FLASHES; i++) {
      this.frames.push(...Array(FLASH_TICKS).fill(last))
      this.frames.push(...Array(FLASH_TICKS).fill(null))
    }

    this.frames[this.i]?.classList.add('red')
  }

  tick() {
    this.frames[this.i]?.classList.remove('red')
    this.i = (this.i + 1) % this.frames.length
    this.frames[this.i]?.classList.add('red')
  }
}

// Go clockwise around the edge of an element, starting from the top left
function hangLights(el) {
  const lights = document.createElement('div')

  lights.className = 'lights'

  // Bulbs point away from the sign, and the ones on the corners point diagonally
  const hang = (left, top, degrees, isCorner) => {
    const light = document.createElement('div')

    light.className = 'light'
    light.style.left = `${left * 100}%`
    light.style.top = `${top * 100}%`
    light.style.transform = `rotate(${isCorner ? degrees - 45 : degrees}deg)`
    lights.append(light)
  }

  for (let i = 0; i < LIGHTS_ACROSS; i++) hang(i / LIGHTS_ACROSS, 0, 0, i === 0)
  for (let i = 0; i < LIGHTS_DOWN; i++) hang(1, i / LIGHTS_DOWN, 90, i === 0)
  for (let i = 0; i < LIGHTS_ACROSS; i++) hang(1 - i / LIGHTS_ACROSS, 1, 180, i === 0)
  for (let i = 0; i < LIGHTS_DOWN; i++) hang(0, 1 - i / LIGHTS_DOWN, 270, i === 0)

  el.append(lights)
}

// A random number that's within 40% of n
function vary(n) {
  return n * (0.6 + 0.8 * Math.random())
}

// Draw each kind of flake once, so that they can be stamped out quickly
function flakeSprites(size, scale) {
  return FLAKES.map(flake => {
    const el = document.createElement('canvas')
        , ctx = el.getContext('2d')

    el.width = el.height = Math.ceil(size * 2 * scale)

    ctx.scale(scale, scale)
    ctx.font = `${size}px monospace`
    ctx.fillStyle = 'white'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(flake, size, size)

    return el
  })
}

class Snow {
  constructor({ size, speed, density, zIndex }) {
    this.size = size
    this.speed = speed
    this.density = density
    this.flakes = []
    this.landed = false

    this.scale = Math.min(window.devicePixelRatio, 2)
    this.sprites = flakeSprites(size, this.scale)

    this.el = document.createElement('canvas')
    this.el.className = 'snow'
    this.el.setAttribute('aria-hidden', 'true')

    this.el.style.zIndex = zIndex

    this.ctx = this.el.getContext('2d')

    document.body.append(this.el)

    this.last = performance.now()
    this.step = this.step.bind(this)
    requestAnimationFrame(this.step)
  }

  // Match the screen's size, and have enough flakes to fill it
  resize() {
    const { clientWidth: width, clientHeight: height } = this.el

    if (width === this.width && height === this.height) return

    Object.assign(this, { width, height })

    this.el.width = width * this.scale
    this.el.height = height * this.scale

    const numFlakes = Math.round(this.density * width * height / this.size ** 2)

    this.flakes = Array.from({ length: numFlakes }, (_, i) =>
      this.flakes[i] || this.randomFlake()
    )
  }

  // Flakes start somewhere above the screen, so that they arrive a few at a time
  randomFlake() {
    return {
      sprite: this.sprites[Math.floor(Math.random() * this.sprites.length)],
      x: Math.random(),
      y: -Math.random() * this.height,
      speed: vary(this.speed),
      sway: vary(this.size * SWAY),
      swayMs: vary(SWAY_MS),
      phase: Math.random() * 2 * Math.PI,
    }
  }

  step(now) {
    // Don't leap ahead after the tab has been in the background
    const elapsed = Math.min(now - this.last, 100)

    this.last = now
    this.resize()

    const { ctx, size, scale, width, height } = this

    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.clearRect(0, 0, width, height)

    this.flakes.forEach(flake => {
      flake.y += flake.speed * elapsed / 1000

      if (flake.y > height + size) {
        flake.x = Math.random()
        flake.y = -size
        this.landed = true
      }

      const x = flake.x * width + flake.sway * Math.sin(flake.phase + now / flake.swayMs * Math.PI)

      // The sprites are twice as big as the flakes, so this centers them
      if (flake.y > -size) {
        ctx.drawImage(flake.sprite, x - size, flake.y - size, size * 2, size * 2)
      }
    })

    requestAnimationFrame(this.step)
  }
}

function svgElement(name, attrs) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name)

  Object.entries(attrs).forEach(([ key, value ]) => el.setAttribute(key, value))

  return el
}

class Pile {
  constructor() {
    const numColumns = Math.ceil(window.innerWidth / PILE_COLUMN) + 1

    this.heights = Array(numColumns).fill(0)

    // Some columns catch more snow than others, which makes the drifts
    this.chances = this.heights.map(() => PILE_CHANCE * (0.3 + 0.7 * Math.random()))

    // One unit across is one column (stretched to fit the screen), and one unit
    // down is one pixel. The svg is 1px tall, and the pile overflows out the top.
    const svg = svgElement('svg', {
      class: 'pile',
      viewBox: `0 0 ${numColumns - 1} 1`,
      preserveAspectRatio: 'none',
      'aria-hidden': 'true',
    })

    this.path = svgElement('path', {})

    svg.append(this.path)
    document.body.append(svg)
  }

  // Ease each column toward the average of its neighbors. This smooths out small
  // lumps right away, but leaves wide hills mostly alone.
  settle() {
    const { heights } = this

    this.heights = heights.map((height, i) => {
      const left = heights[i - 1] ?? height
          , right = heights[i + 1] ?? height

      return height + PILE_SETTLE * ((left + right) / 2 - height)
    })
  }

  // Curve from midpoint to midpoint, with the columns as the control points
  draw() {
    const ys = this.heights.map(height => 1 - height)
        , last = ys.length - 1

    const curves = ys.slice(0, -1).map((y, x) =>
      `Q ${x} ${y} ${x + 0.5} ${(y + ys[x + 1]) / 2}`
    )

    this.path.setAttribute('d', [
      `M 0 ${ys[0]}`,
      ...curves,
      `L ${last} ${ys[last]}`,
      `V 1 H 0 Z`,
    ].join(' '))
  }

  tick() {
    this.chances.forEach((chance, i) => {
      if (Math.random() < chance) this.heights[i] += PILE_GRAIN
    })

    this.settle()
    this.draw()
  }
}

function main() {
  const els = Array.from(document.querySelectorAll('.greeting'))
      , chase = new Chase(els.flatMap(splitLetters))
      , layers = LAYERS.map(layer => new Snow(layer))
      , pile = new Pile()

  hangLights(document.querySelector('.sign'))

  setInterval(() => {
    chase.tick()

    // Wait for the first snow to reach the ground
    if (layers.some(layer => layer.landed)) pile.tick()
  }, TICK_MS)
}

main()
