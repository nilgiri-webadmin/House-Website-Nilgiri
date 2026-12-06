import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ExternalLink, Flame, HandHeart, HousePlus, RefreshCw } from 'lucide-react';
import { warmth } from '../../data/warmth';

// An <img> that turns into a text badge when the file is missing.
export const LogoImage = ({ src, alt, label, className = '' }) => {
  const [failed, setFailed] = useState(!src);
  if (failed) {
    return (
      <span className={`wm-logo-text ${className}`} role="img" aria-label={alt}>
        {label}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={`wm-logo-img ${className}`}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
};

export const WarmthMark = () => {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="wm-mark wm-mark-fallback" role="img" aria-label={warmth.logo.alt}>
        <Flame size={36} aria-hidden="true" />
      </span>
    );
  }
  return (
    <img
      src={warmth.logo.src}
      alt={warmth.logo.alt}
      className="wm-mark"
      onError={() => setFailed(true)}
    />
  );
};

export const PartnerStrip = () => {
  const [nilgiri, sahara, bhumi] = warmth.partners;
  return (
    <div className="wm-partners">
      <div className="wm-partners-row">
        <LogoImage src={nilgiri.logo} alt={`${nilgiri.name} ${nilgiri.role}`} label={nilgiri.name} />
        <span className="wm-partners-x" aria-hidden="true">×</span>
        <LogoImage src={sahara.logo} alt={`${sahara.name} ${sahara.role}`} label={sahara.name} />
      </div>
      {bhumi && (
        <div className="wm-partners-row wm-partners-assoc">
          <span>in association with</span>
          <LogoImage src={bhumi.logo} alt={bhumi.name} label={bhumi.name} />
        </div>
      )}
    </div>
  );
};

export const LoadError = ({ onRetry }) => (
  <div className="wm-notice wm-notice-error" role="alert">
    <AlertTriangle size={18} aria-hidden="true" />
    <p>We couldn't load the collection centres. Check your connection and try again.</p>
    <button type="button" className="wm-btn wm-btn-ghost" onClick={onRetry}>
      <RefreshCw size={16} aria-hidden="true" /> Try again
    </button>
  </div>
);

export const PickupCta = ({ cityName }) => {
  if (!warmth.pickupFormUrl) return null;
  return (
    <section className="wm-pickup" aria-labelledby="wm-pickup-title">
      <HandHeart size={28} aria-hidden="true" className="wm-pickup-icon" />
      <div>
        <h2 id="wm-pickup-title" className="wm-h2">Can't travel to a centre?</h2>
        <p>
          Request a pickup from your home{cityName ? ` in ${cityName}` : ''}. A volunteer may accept
          it and get in touch to collect your clothes.
        </p>
      </div>
      <a
        href={warmth.pickupFormUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="wm-btn wm-btn-primary"
      >
        Request a pickup <ExternalLink size={16} aria-hidden="true" />
        <span className="wm-sr-only"> (opens in a new tab)</span>
      </a>
    </section>
  );
};

export const HostCta = ({ city }) => {
  if (!warmth.acceptHosts) return null;
  return (
    <section className="wm-pickup" aria-labelledby="wm-host-title">
      <HousePlus size={28} aria-hidden="true" className="wm-pickup-icon" />
      <div>
        <h2 id="wm-host-title" className="wm-h2">Could your place be a centre?</h2>
        <p>
          Offer your home or housing society{city ? ` in ${city.name}` : ''} as a drop-off point. The team
          reviews every offer before it is listed.
        </p>
      </div>
      <Link to={`/warmth/host${city ? `?city=${city.slug}` : ''}`} className="wm-btn wm-btn-primary">
        Host a centre
      </Link>
    </section>
  );
};
