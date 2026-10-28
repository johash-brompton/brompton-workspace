import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { WorkspaceProvider } from '@/api/workspace'
import { loadFeatures, panelsFor } from '@/shell/features'
import { Shell } from '@/shell/Shell'
import '@/styles/globals.css'

const features = loadFeatures()

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root')

createRoot(root).render(
  <StrictMode>
    <WorkspaceProvider panels={panelsFor(features)}>
      <Shell />
    </WorkspaceProvider>
  </StrictMode>,
)
