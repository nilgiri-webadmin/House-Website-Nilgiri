import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flame, X } from 'lucide-react';
import { warmth } from '../data/warmth';
import { formatShortRange } from '../lib/warmth';
import './WarmthBanner.css';

// Home-page call to action for the Project Warmth drive. Hidden when
// `promote` is false in src/data/warmth.js; dismissing hides it for the session.
const STORAGE_KEY = 'warmth-banner-dismissed';

const WarmthBanner = () => {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (!warmth.promote || dismissed) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // private mode: it just comes back next visit
    }
  };

  return (
    <aside className="warmth-banner" aria-label={warmth.title}>
      <Link to="/warmth" className="warmth-banner-link">
        <Flame size={18} aria-hidden="true" className="warmth-banner-icon" />
        <span className="warmth-banner-text">
          <strong>{warmth.title}</strong>
          <span>
            Donate winter clothes ·{' '}
            {formatShortRange(warmth.dates.cityCollectionFrom, warmth.dates.collectionUntil)}
          </span>
        </span>
        <span className="warmth-banner-cta">
          Find a centre <ArrowRight size={16} aria-hidden="true" />
        </span>
      </Link>
      <button type="button" className="warmth-banner-close" onClick={dismiss} aria-label="Dismiss Project Warmth banner">
        <X size={18} aria-hidden="true" />
      </button>
    </aside>
  );
};

export default WarmthBanner;
