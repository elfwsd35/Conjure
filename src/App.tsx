import { useCallback, useState } from 'react'
import { getCameraErrorMessage } from './camera/camera'
import Stage from './components/Stage'

export default function App() {
  const [started, setStarted] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const handleStart = () => {
    setErrorMessage('')
    setStarted(true)
  }

  const handleError = useCallback((error: unknown) => {
    setErrorMessage(getCameraErrorMessage(error))
    setStarted(false)
  }, [])

  if (started) return <Stage onError={handleError} />

  return (
    <main className="intro">
      <h1>Conjure</h1>
      <p>Control fire, glass and lightning with your bare hands.</p>
      <button type="button" onClick={handleStart}>
        Start camera
      </button>
      <p className="intro-note">Your video never leaves this browser.</p>
      {errorMessage && (
        <p className="intro-error" role="alert">
          {errorMessage}
        </p>
      )}
    </main>
  )
}