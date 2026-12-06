import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Share2 } from 'lucide-react';

// Web Share where the device has it, otherwise copy the link. Plus a WhatsApp link.
const ShareBar = ({ title, text, path }) => {
  const [status, setStatus] = useState('');
  const timer = useRef(null);
  const url = `${window.location.origin}${path}`;

  useEffect(() => () => clearTimeout(timer.current), []);

  const say = (message) => {
    setStatus(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(''), 4000);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      say('Link copied');
    } catch {
      say(`Copy this link: ${url}`);
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return; // closed the share sheet
      }
    }
    await copyLink();
  };

  return (
    <div className="wm-share">
      <button type="button" className="wm-btn wm-btn-ghost" onClick={share}>
        <Share2 size={16} aria-hidden="true" /> Share this page
      </button>
      <a
        className="wm-btn wm-btn-whatsapp"
        href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle size={16} aria-hidden="true" /> Share on WhatsApp
      </a>
      <p className="wm-share-status" role="status" aria-live="polite">{status}</p>
    </div>
  );
};

export default ShareBar;
