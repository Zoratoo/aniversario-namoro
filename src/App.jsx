import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

const ANSWER = 'GELATO'
const MAX_TRIES = 6
const WORD_LENGTH = 6

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
]

function normalizeChar(char) {
  return char
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toUpperCase()
}

function sanitizeGuess(value) {
  return value
    .split('')
    .map(normalizeChar)
    .filter((char) => /^[A-Z]$/.test(char))
    .join('')
    .slice(0, WORD_LENGTH)
}

function createEmptyGuess() {
  return Array.from({ length: WORD_LENGTH }, () => '')
}

function createConfettiPieces(count = 24) {
  const colors = ['#ef8db1', '#f4d36e', '#8ccf8b', '#7cc7ff', '#ffffff']

  return Array.from({ length: count }, (_, index) => ({
    id: `${Date.now()}-${index}-${Math.random().toString(16).slice(2)}`,
    left: `${Math.random() * 100}%`,
    delay: `${Math.random() * 0.35}s`,
    duration: `${1.8 + Math.random() * 1.1}s`,
    rotate: `${Math.random() * 720 - 360}deg`,
    size: `${6 + Math.random() * 8}px`,
    color: colors[index % colors.length],
    drift: `${(Math.random() * 2 - 1) * 90}px`,
  }))
}

function scoreGuess(guess) {
  const answerLetters = ANSWER.split('')
  const guessLetters = guess.split('')
  const result = Array(WORD_LENGTH).fill('absent')
  const remaining = {}

  answerLetters.forEach((letter) => {
    remaining[letter] = (remaining[letter] ?? 0) + 1
  })

  guessLetters.forEach((letter, index) => {
    if (letter === answerLetters[index]) {
      result[index] = 'correct'
      remaining[letter] -= 1
    }
  })

  guessLetters.forEach((letter, index) => {
    if (result[index] === 'correct') return
    if ((remaining[letter] ?? 0) > 0) {
      result[index] = 'present'
      remaining[letter] -= 1
    }
  })

  return result
}

function App() {
  const [currentGuess, setCurrentGuess] = useState(() => createEmptyGuess())
  const [activeCellIndex, setActiveCellIndex] = useState(0)
  const [guesses, setGuesses] = useState([])
  const [statuses, setStatuses] = useState([])
  const [gameState, setGameState] = useState('playing')
  const [confetti, setConfetti] = useState([])
  const [message, setMessage] = useState('Digite qualquer combinação de 6 letras e pressione Enter.')

  const keyboardState = useMemo(() => {
    const priority = { absent: 0, present: 1, correct: 2 }
    const nextState = {}

    statuses.forEach((row, rowIndex) => {
      row.forEach((status, colIndex) => {
        const letter = guesses[rowIndex]?.[colIndex]
        if (!letter) return

        if (!nextState[letter] || priority[status] > priority[nextState[letter]]) {
          nextState[letter] = status
        }
      })
    })

    return nextState
  }, [guesses, statuses])

  const hasEnded = gameState !== 'playing'
  const currentGuessString = currentGuess.join('')

  const commitGuess = useCallback(
    (rawGuess) => {
    const guess = sanitizeGuess(rawGuess)

    if (guess.length !== WORD_LENGTH) {
      setMessage('Preencha os 6 quadrados antes de apertar Enter.')
      return
    }

    if (hasEnded) {
      return
    }

    const nextStatuses = scoreGuess(guess)
    const nextGuessCount = guesses.length + 1

    setGuesses((previous) => [...previous, guess])
    setStatuses((previous) => [...previous, nextStatuses])
    setCurrentGuess(createEmptyGuess())
    setActiveCellIndex(0)

    if (guess === ANSWER) {
      setConfetti(createConfettiPieces())
      setGameState('won')
      setMessage('Acertou. GELATO ficou perfeito em 5 anos de história.')
      return
    }

    if (nextGuessCount >= MAX_TRIES) {
      setGameState('lost')
      setMessage('Fim das 6 tentativas. A palavra era GELATO.')
      return
    }

    setMessage('Boa. Faça outra tentativa quando quiser.')
    },
    [guesses, hasEnded],
  )

  useEffect(() => {
    if (gameState !== 'won') {
      return undefined
    }

    const cleanup = window.setTimeout(() => {
      setConfetti([])
    }, 3200)

    return () => window.clearTimeout(cleanup)
  }, [gameState])

  const handleKeyPress = useCallback(
    (key) => {
    if (hasEnded) return

    if (key === 'ENTER') {
      commitGuess(currentGuessString)
      return
    }

    if (key === 'BACKSPACE') {
      setCurrentGuess((previous) => {
        const nextGuess = [...previous]

        if (nextGuess[activeCellIndex]) {
          nextGuess[activeCellIndex] = ''
          return nextGuess
        }

        for (let index = activeCellIndex - 1; index >= 0; index -= 1) {
          if (nextGuess[index]) {
            nextGuess[index] = ''
            setActiveCellIndex(index)
            return nextGuess
          }
        }

        return nextGuess
      })
      return
    }

    if (/^[A-Z]$/.test(key)) {
      setCurrentGuess((previous) => {
        const nextGuess = [...previous]
        nextGuess[activeCellIndex] = key
        return nextGuess
      })

      if (activeCellIndex < WORD_LENGTH - 1) {
        setActiveCellIndex((previous) => Math.min(previous + 1, WORD_LENGTH - 1))
      }
    }
    },
    [activeCellIndex, commitGuess, currentGuessString, hasEnded],
  )

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Enter') {
        event.preventDefault()
        handleKeyPress('ENTER')
        return
      }

      if (event.key === 'Backspace') {
        event.preventDefault()
        handleKeyPress('BACKSPACE')
        return
      }

      if (event.ctrlKey || event.metaKey || event.altKey) return

      const key = normalizeChar(event.key)
      if (/^[A-Z]$/.test(key)) {
        event.preventDefault()
        handleKeyPress(key)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleKeyPress])

  function renderCell(guess, index, rowIndex) {
    const isCurrentRow = rowIndex === guesses.length && !hasEnded
    const letter = guess?.[index] ?? (isCurrentRow ? currentGuess[index] ?? '' : '')
    const status = statuses[rowIndex]?.[index]
    const isFilled = Boolean(letter)
    const isActiveCell = isCurrentRow && index === activeCellIndex

    return (
      <div
        key={`${rowIndex}-${index}`}
        className={`tile ${status ?? ''} ${isFilled ? 'filled' : ''} ${
          isCurrentRow ? 'current' : ''
        } ${isActiveCell ? 'active' : ''}`}
        role={isCurrentRow ? 'button' : undefined}
        tabIndex={isCurrentRow ? 0 : undefined}
        onClick={() => {
          if (!isCurrentRow) return
          setActiveCellIndex(index)
        }}
        onKeyDown={(event) => {
          if (!isCurrentRow) return
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            setActiveCellIndex(index)
          }
        }}
      >
        <span>{letter}</span>
      </div>
    )
  }

  return (
    <main className="app-shell">
      {confetti.length > 0 ? (
        <div className="confetti-layer" aria-hidden="true">
          {confetti.map((piece) => (
            <span
              key={piece.id}
              className="confetti-piece"
              style={{
                left: piece.left,
                '--delay': piece.delay,
                '--duration': piece.duration,
                '--rotate': piece.rotate,
                '--size': piece.size,
                '--color': piece.color,
                '--drift': piece.drift,
              }}
            />
          ))}
        </div>
      ) : null}

      <section className="hero-card">
        <p className="eyebrow">5 anos de nós</p>
        <h1>Nosso termo.</h1>
        <p className="lead">
          Uma página só, um jogo só, e um detalhe romântico para celebrar 5 anos.
        </p>
      </section>

      <section
        className={`game-card ${gameState === 'won' ? 'game-card--won' : ''}`}
        aria-label="Jogo TERMO com palavra secreta"
      >
        <div className="status-bar">
          <span>
            {guesses.length >= MAX_TRIES ? MAX_TRIES : guesses.length + 1}/6 tentativas
          </span>
          <span>{gameState === 'won' ? 'Acertou' : gameState === 'lost' ? 'Fim' : 'Em jogo'}</span>
        </div>

        <p className="message" aria-live="polite">
          {message}
        </p>

        <div className="board" role="grid" aria-label="Tabuleiro do jogo">
          {Array.from({ length: MAX_TRIES }).map((_, rowIndex) => {
            const guess = guesses[rowIndex]
            return (
              <div className="board-row" role="row" key={rowIndex}>
                {Array.from({ length: WORD_LENGTH }).map((__, index) =>
                  renderCell(guess, index, rowIndex),
                )}
              </div>
            )
          })}
        </div>

        <div className="keyboard" aria-label="Teclado virtual">
          {KEYBOARD_ROWS.map((row) => (
            <div className="keyboard-row" key={row.join('-')}>
              {row.map((key) => (
                <button
                  type="button"
                  key={key}
                  className={`key ${keyboardState[key] ?? ''}`}
                  onClick={() => handleKeyPress(key)}
                  disabled={hasEnded}
                >
                  {key}
                </button>
              ))}
            </div>
          ))}

          <div className="keyboard-row keyboard-row-actions">
            <button type="button" className="key wide" onClick={() => handleKeyPress('ENTER')}>
              Enter
            </button>
            <button
              type="button"
              className="key wide"
              onClick={() => handleKeyPress('BACKSPACE')}
            >
              Apagar
            </button>
          </div>
        </div>

        <div className="footer-note">
          <p>Toque na tela ou use o teclado do aparelho. Sem bloqueio, sem rotas, sem distrações.</p>
          <button
            type="button"
            className="restart"
            onClick={() => {
              setCurrentGuess(createEmptyGuess())
              setActiveCellIndex(0)
              setGuesses([])
              setStatuses([])
              setGameState('playing')
              setMessage('Digite qualquer combinação de 6 letras e pressione Enter.')
            }}
          >
            Jogar de novo
          </button>
        </div>
      </section>
    </main>
  )
}

export default App
