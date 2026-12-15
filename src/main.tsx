import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AppUpdateService } from './services/AppUpdateService';

AppUpdateService.init();

createRoot(document.getElementById('root')!).render(<App />);
