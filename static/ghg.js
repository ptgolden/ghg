const TICK_MS = 100
    , NUM_FLASHES = 3
    , FLASH_TICKS = 2 // How long each flash stays on, and then off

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

function main() {
  const els = Array.from(document.querySelectorAll('.greeting'))
      , chase = new Chase(els.flatMap(splitLetters))

  setInterval(() => chase.tick(), TICK_MS)
}

main()
