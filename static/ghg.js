const TICK_MS = 100
    , NUM_FLASHES = 3
    , FLASH_TICKS = 2 // How long each flash stays on, and then off

// Repeated flakes are picked more often. (\uFE0E keeps the snowflake from being an emoji)
const FLAKES = ['·', '·', '·', '•', '•', '●', '❄\uFE0E']

// From back to front
//   size: font size and line height, in pixels
//   ticks: ticks between each fall
//   chance: chance of a flake at each character in a row
//   zIndex: -1 is behind the text, 1 is in front of it
const LAYERS = [
  { size: 7, ticks: 3, chance: 0.04, zIndex: -1 },
  { size: 10, ticks: 2, chance: 0.05, zIndex: -1 },
  { size: 18, ticks: 2, chance: 0.02, zIndex: 1 },
]

const LIGHTS_ACROSS = 12 // Lights along the top and bottom of the sign
    , LIGHTS_DOWN = 6 // Lights along each side

const SWAY = 1.5 // How far each layer drifts to either side, relative to its size
    , SWAY_MS = 3000 // Time to drift from one side to the other

const PILE_COLUMN = 40 // Width between the points on top of the pile, in pixels
    , PILE_GRAIN = 1 // How much each landing flake adds to a column, in pixels
    , PILE_CHANCE = 0.75 // Highest chance of a flake landing on a column every tick
    , PILE_SLOPE = 15 // Flakes roll downhill if the next column is this much lower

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

function randomFlake() {
  return FLAKES[Math.floor(Math.random() * FLAKES.length)]
}

function randomRow(size, chance) {
  // Characters are a bit wider than half their size, so this fills the screen
  const length = Math.ceil(window.innerWidth / (size / 2))

  return Array.from({ length }, () =>
    Math.random() < chance ? randomFlake() : ' '
  ).join('')
}

class Snow {
  constructor({ size, ticks, chance, zIndex }) {
    this.size = size
    this.ticks = ticks
    this.chance = chance
    this.i = 0
    this.rows = []
    this.landed = false

    this.el = document.createElement('pre')
    this.el.className = 'snow'
    this.el.setAttribute('aria-hidden', 'true')

    Object.assign(this.el.style, {
      fontSize: `${size}px`,
      lineHeight: `${size}px`,
      zIndex,
    })

    document.body.append(this.el)

    this.sway()
    this.fall()
  }

  sway() {
    const x = this.size * SWAY

    // Hang off the edges, so that no gaps show while the layer is moving
    Object.assign(this.el.style, {
      left: `-${x}px`,
      right: `-${x}px`,
      bottom: `-${this.size}px`,
    })

    // Bigger flakes take a little longer, so the layers don't move in unison
    this.el.animate({ translate: [`-${x}px`, `${x}px`] }, {
      duration: SWAY_MS + this.size * 50,
      direction: 'alternate',
      easing: 'ease-in-out',
      iterations: Infinity,
    })
  }

  // Add a new row at the top, drop any that are off the bottom, and glide down a line
  fall() {
    const numLines = Math.ceil(window.innerHeight / this.size) + 1

    this.rows = [randomRow(this.size, this.chance), ...this.rows].slice(0, numLines)

    this.el.textContent = this.rows.join('\n')

    if (this.rows.length === numLines) this.landed = true

    this.el.animate(
      { transform: [`translateY(-${this.size}px)`, 'none'] },
      this.ticks * TICK_MS
    )
  }

  tick() {
    this.i += 1

    if (this.i === this.ticks) {
      this.i = 0
      this.fall()
    }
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

  land(column) {
    const { heights } = this

    const lowest = [column - 1, column + 1]
      .filter(i => i in heights)
      .reduce((a, b) => heights[b] < heights[a] ? b : a)

    const rolls = heights[column] - heights[lowest] >= PILE_SLOPE

    heights[rolls ? lowest : column] += PILE_GRAIN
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
      if (Math.random() < chance) this.land(i)
    })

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
    layers.forEach(layer => layer.tick())

    // Wait for the first snow to reach the ground
    if (layers.some(layer => layer.landed)) pile.tick()
  }, TICK_MS)
}

main()
