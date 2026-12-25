const TICK_MS = 100
    , NUM_FLASHES = 3
    , FLASH_TICKS = 2 // How long each flash stays on, and then off

// Repeated flakes are picked more often. (\uFE0E keeps the snowflake from being an emoji)
const FLAKES = ['·', '·', '·', '•', '•', '●', '❄\uFE0E']
    , DX = 1 // Characters that every other line is offset by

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

    this.el = document.createElement('pre')
    this.el.className = 'snow'
    this.el.setAttribute('aria-hidden', 'true')

    Object.assign(this.el.style, {
      fontSize: `${size}px`,
      lineHeight: `${size}px`,
      zIndex,
    })

    document.body.append(this.el)

    this.fall()
  }

  // Add a new row at the top, and drop any that are off the bottom
  fall() {
    const numLines = Math.ceil(window.innerHeight / this.size)

    this.rows = [randomRow(this.size, this.chance), ...this.rows].slice(0, numLines)

    this.el.textContent = this.rows
      .map((row, line) => ' '.repeat(line % 2 * DX) + row)
      .join('\n')
  }

  tick() {
    this.i += 1

    if (this.i === this.ticks) {
      this.i = 0
      this.fall()
    }
  }
}

function main() {
  const els = Array.from(document.querySelectorAll('.greeting'))
      , chase = new Chase(els.flatMap(splitLetters))
      , layers = LAYERS.map(layer => new Snow(layer))

  setInterval(() => {
    chase.tick()
    layers.forEach(layer => layer.tick())
  }, TICK_MS)
}

main()
