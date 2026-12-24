import { createRoot } from 'react-dom/client'
import App from './App'
import './style.css'

// demande au navigateur de ne pas effacer les données quand la place manque
void navigator.storage?.persist?.()

createRoot(document.getElementById('root')!).render(<App />)
