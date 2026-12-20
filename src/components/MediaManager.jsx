import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api, assetUrl } from '../lib/api.js';
import { ImageUpload, IconButton, useConfirm, useToast } from './ui.jsx';

// Banner, logo and gallery uploads for an event. `onChange(eventDto)` receives the refreshed event.
export default function MediaManager({ event, onChange, layout = 'row' }) {
  const toast = useToast(); const confirm = useConfirm(); const [busy, setBusy] = useState(false);
  const up = (kind) => async (file) => { const e = await api.upload(`/api/events/${event.id}/${kind}`, file); onChange(e); toast.success(kind === 'banner' ? 'Banner updated' : 'Logo updated'); };
  const addImg = async (file) => { const img = await api.upload(`/api/events/${event.id}/images`, file); onChange({ ...event, images: [...event.images, img] }); toast.success('Image added'); };
  const delImg = async (img) => {
    if (!(await confirm({ title: 'Remove this image?', message: 'It will disappear from your event page gallery.', confirmText: 'Remove', danger: true }))) return;
    setBusy(true); try { await api.del(`/api/events/${event.id}/images/${img.id}`); onChange({ ...event, images: event.images.filter((i) => i.id !== img.id) }); } catch (x) { toast.error(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="stack lg">
      <div className={layout === 'row' ? 'grid' : 'stack'} style={layout === 'row' ? { gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr)' } : undefined}>
        <ImageUpload label="Event banner" hint="Wide image, shown at the top of your page. Up to 5 MB." value={event.bannerUrl} onFile={up('banner')} height={170} floatingActions />
        <ImageUpload label="Event logo" hint="Square works best." value={event.logoUrl} onFile={up('logo')} height={170} floatingActions />
      </div>
      <div className="stack sm">
        <div><b style={{ fontSize: '.9rem' }}>Gallery</b><div className="hint">Optional. Up to 10 extra photos shown on your page ({event.images.length}/10).</div></div>
        <div className="grid c4 keep2">
          {event.images.map((img) => (<div key={img.id} className="dropzone gallery-image" style={{ height: 110, borderStyle: 'solid' }}><img src={assetUrl(img.url)} alt="Gallery" /><div className="over"><IconButton className="media-remove-btn" icon={Trash2} label="Remove image" variant="secondary" disabled={busy} onClick={() => delImg(img)} /></div></div>))}
          {event.images.length < 10 && <ImageUpload value="" onFile={addImg} height={110} compact />}
        </div>
      </div>
    </div>
  );
}
