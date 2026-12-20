import { Compass } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { Button, Empty } from '../components/ui.jsx';
import { useTitle } from '../lib/hooks.js';

export default function NotFound() {
  useTitle('Page not found');
  return (<div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 20 }}><div className="stack" style={{ alignItems: 'center' }}><Logo />
    <Empty icon={Compass} title="We could not find that page" text="The link may be broken or the page may have moved." action={<Button to="/">Back to home</Button>} /></div></div>);
}
