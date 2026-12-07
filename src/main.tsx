import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';
import { dbReady } from './data/db';

const root = document.getElementById('root');
if (!root) throw new Error('The OrbitMc page could not start.');
root.innerHTML = '<div class="app-loading" role="status">OrbitMc</div>';
void dbReady.then(() => createRoot(root).render(<StrictMode><App/></StrictMode>));
