import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {PublicLivePage} from './components/PublicLivePage.tsx';
import {publicIdFromLocation} from './lib/publicLink.ts';
import './index.css';

const publicId = publicIdFromLocation();

createRoot(document.getElementById('root')!).render(
  publicId ? <PublicLivePage publicId={publicId} /> : <App />,
);
