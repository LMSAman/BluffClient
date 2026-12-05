import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Home from './pages/Home'
import Create from './pages/Create'
import RoomPage from './pages/Room'
import Toasts from './components/Toasts'
import { getConfig } from './lib/api'
import { useGame } from './store/game'
import { useVoice } from './lib/voice'

export default function App() {
  const setStickerDefs = useGame((s) => s.setStickerDefs)
  useEffect(() => {
    getConfig()
      .then((c) => {
        setStickerDefs(c.stickers)
        useVoice.getState().setIceServers(c.iceServers ?? [])
      })
      .catch(() => {})
  }, [setStickerDefs])

  return (
    <>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/create" element={<Create />} />
        <Route path="/r/:code" element={<RoomPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toasts />
    </>
  )
}
