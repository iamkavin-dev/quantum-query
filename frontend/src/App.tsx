import { useEffect, useState } from 'react'

const apiUrl = import.meta.env.VITE_API_URL

export default function App() {
  const [status, setStatus] = useState('Checking backend…')

  useEffect(() => {
    async function checkBackend() {
      if (!apiUrl) {
        setStatus('Set VITE_API_URL in frontend/.env')
        return
      }

      try {
        const response = await fetch(`${apiUrl}/api/health`)
        if (!response.ok) throw new Error('Health check failed')

        const data = await response.json()
        setStatus(data.status === 'ok' ? 'Backend connected' : 'Unexpected API response')
      } catch {
        setStatus('Could not connect to the backend')
      }
    }

    void checkBackend()
  }, [])

  return (
    <main>
      <h1>Quantum Query</h1>
      <p role="status">{status}</p>
    </main>
  )
}