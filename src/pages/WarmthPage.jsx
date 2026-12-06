import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MotionConfig, motion as Motion } from 'framer-motion';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Info,
  LoaderCircle,
  LocateFixed,
  MapPinned,
  Package,
  Shirt,
} from 'lucide-react';
import { warmth } from '../data/warmth';
import { useWarmthCentres } from '../hooks/useWarmthCentres';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { formatDay, locationMessages, nearestCity, requestLocation } from '../lib/warmth';
import {
  FallbackNotice,
  LoadError,
  PartnerStrip,
  PickupCta,
  WarmthMark,
} from '../components/warmth/WarmthBits';
import ShareBar from '../components/warmth/ShareBar';
import './WarmthPage.css';

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.45, ease: 'easeOut' },
};

const CityGrid = ({ status, centres }) => {
  const counts = {};
  for (const c of centres) {
    counts[c.city] ??= { active: 0, full: 0 };
    counts[c.city][c.status === 'full' ? 'full' : 'active'] += 1;
  }

  return (
    <ul className="wm-city-grid">
      {warmth.cities.map((city) => {
        const count = counts[city.slug] || { active: 0, full: 0 };
        let label;
        if (status === 'loading') label = null;
        else if (status === 'error') label = 'See centres';
        else if (count.active > 0) label = `${count.active} active ${count.active === 1 ? 'centre' : 'centres'}`;
        else if (count.full > 0) label = 'All centres full';
        else label = 'Centres coming soon';

        return (
          <li key={city.slug}>
            <Link to={`/warmth/${city.slug}`} className="wm-city-card">
              <span className="wm-city-name">{city.name}</span>
              <span className="wm-city-meta">
                {label === null ? (
                  <span className="wm-skel wm-skel-count" aria-label="Loading centre count" />
                ) : (
                  <span className={`wm-city-count ${count.active > 0 ? 'has-centres' : ''}`}>{label}</span>
                )}
                <ArrowRight size={18} className="wm-city-arrow" aria-hidden="true" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

const WarmthPage = () => {
  useDocumentTitle('Project Warmth | Nilgiri House');
  const navigate = useNavigate();
  const location = useLocation();
  const { status, centres, source, retry } = useWarmthCentres();
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState('');
  const notice = location.state?.notice;
  const { dates, donate } = warmth;

  const findNearest = async () => {
    setLocating(true);
    setLocationNote('');
    try {
      const point = await requestLocation();
      const nearest = nearestCity(point);
      navigate(`/warmth/${nearest.city.slug}`, {
        state: { userLocation: point, nearestKm: nearest.km },
      });
    } catch (error) {
      setLocationNote(locationMessages[error?.reason] || locationMessages.unavailable);
    } finally {
      setLocating(false);
    }
  };

  const steps = [
    {
      icon: Shirt,
      title: 'Collect',
      body: `Gather clean, wearable winter clothes: ${donate.items.join(', ').toLowerCase()}.`,
    },
    {
      icon: MapPinned,
      title: 'Find a centre',
      body: 'Pick your city, or let us find the nearest one, to see centres with timings and directions.',
    },
    {
      icon: Package,
      title: warmth.pickupFormUrl ? 'Drop off or request a pickup' : 'Drop off',
      body: warmth.pickupFormUrl
        ? "Drop your bag at the centre during its hours. Can't travel? Request a pickup and a volunteer may collect it from home."
        : 'Drop your bag at the centre during its open hours. The volunteers there take it from there.',
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <main className="warmth-page">
        {notice && (
          <div className="wm-notice" role="status">
            <Info size={18} aria-hidden="true" />
            <p>{notice}</p>
          </div>
        )}

        <Motion.section className="wm-hero" {...fadeUp}>
          <WarmthMark />
          <span className="section-tag wm-tag">Winter clothes drive</span>
          <h1 className="wm-title">{warmth.title}</h1>
          <p className="wm-tagline">{warmth.tagline}</p>
          <PartnerStrip />
          <p className="wm-intro">{warmth.intro}</p>

          <div className="wm-hero-actions">
            <button
              type="button"
              className="wm-btn wm-btn-primary wm-btn-lg"
              onClick={findNearest}
              disabled={locating}
              aria-busy={locating}
            >
              {locating ? (
                <LoaderCircle size={18} className="wm-spin" aria-hidden="true" />
              ) : (
                <LocateFixed size={18} aria-hidden="true" />
              )}
              {locating ? 'Finding your location…' : 'Find the nearest centre'}
            </button>
            <a href="#wm-cities" className="wm-btn wm-btn-ghost wm-btn-lg">
              Choose your city
            </a>
          </div>
          <div className="wm-live" aria-live="polite">
            {locationNote && (
              <div className="wm-notice">
                <Info size={18} aria-hidden="true" />
                <p>{locationNote}</p>
              </div>
            )}
          </div>
          <p className="wm-hero-dates">
            <CalendarDays size={16} aria-hidden="true" />
            {formatDay(dates.cityCollectionFrom)} – {formatDay(dates.collectionUntil)}
            {dates.tentative ? ' (dates may change)' : ''}
          </p>
        </Motion.section>

        <section className="wm-section" aria-labelledby="wm-how">
          <h2 id="wm-how" className="wm-h2">How it works</h2>
          <ol className="wm-steps">
            {steps.map((step, i) => {
              const Icon = step.icon;
              return (
                <li key={step.title} className="wm-step">
                  <span className="wm-step-num" aria-hidden="true">{i + 1}</span>
                  <Icon size={22} className="wm-step-icon" aria-hidden="true" />
                  <h3 className="wm-h3">{step.title}</h3>
                  <p>{step.body}</p>
                </li>
              );
            })}
          </ol>
        </section>

        <div className="wm-section wm-two-col">
          <section className="wm-panel" aria-labelledby="wm-donate">
            <h2 id="wm-donate" className="wm-h2">What to donate</h2>
            <ul className="wm-chips">
              {donate.items.map((item) => (
                <li key={item} className="wm-chip">{item}</li>
              ))}
            </ul>
            <h3 className="wm-h3">Please make sure they are</h3>
            <ul className="wm-checks">
              {donate.conditions.map((rule) => (
                <li key={rule}>
                  <Check size={16} aria-hidden="true" /> {rule}
                </li>
              ))}
            </ul>
          </section>

          <section className="wm-panel" aria-labelledby="wm-dates">
            <h2 id="wm-dates" className="wm-h2">Key dates</h2>
            <ol className="wm-timeline">
              <li>
                <span className="wm-timeline-date">From {formatDay(dates.examCentreCollectionFrom)}</span>
                <span>Collection at exam centres</span>
              </li>
              <li>
                <span className="wm-timeline-date">From {formatDay(dates.cityCollectionFrom)}</span>
                <span>Collection points open across each city</span>
              </li>
              <li>
                <span className="wm-timeline-date">Until {formatDay(dates.collectionUntil)}</span>
                <span>Last day to drop off</span>
              </li>
            </ol>
            {dates.tentative && (
              <p className="wm-muted">Dates are tentative. Each centre lists its own dates and hours.</p>
            )}
          </section>
        </div>

        <section className="wm-section" id="wm-cities" aria-labelledby="wm-cities-title">
          <h2 id="wm-cities-title" className="wm-h2">Find a centre in your city</h2>
          {status === 'error' && <LoadError onRetry={retry} />}
          {source === 'fallback' && <FallbackNotice />}
          <CityGrid status={status} centres={centres} />
        </section>

        <PickupCta />

        <section className="wm-section" aria-label="Share">
          <ShareBar title={warmth.title} text={warmth.shareMessage} path="/warmth" />
        </section>
      </main>
    </MotionConfig>
  );
};

export default WarmthPage;
