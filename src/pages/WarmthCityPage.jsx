import React, { useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { MotionConfig, motion as Motion } from 'framer-motion';
import { ArrowLeft, Info, LoaderCircle, LocateFixed, MapPinOff, Search, X } from 'lucide-react';
import { warmth } from '../data/warmth';
import { useWarmthCentres } from '../hooks/useWarmthCentres';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  findCity,
  formatDateRange,
  formatDistance,
  hasCoords,
  locationMessages,
  matchesSearch,
  requestLocation,
  sortByDistance,
  todayIST,
} from '../lib/warmth';
import CentreCard, { CentreCardSkeleton } from '../components/warmth/CentreCard';
import ShareBar from '../components/warmth/ShareBar';
import { FallbackNotice, LoadError, PickupCta } from '../components/warmth/WarmthBits';
import './WarmthPage.css';

const CityView = ({ city }) => {
  useDocumentTitle(`Project Warmth — ${city.name} | Nilgiri House`);
  const location = useLocation();
  const { status, centres, source, retry } = useWarmthCentres();
  const [query, setQuery] = useState('');
  // Set when the visitor arrived from "Find the nearest centre" on /warmth.
  const [userLocation, setUserLocation] = useState(location.state?.userLocation || null);
  const nearestKm = location.state?.nearestKm;
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState('');
  const today = todayIST();

  const cityCentres = useMemo(() => centres.filter((c) => c.city === city.slug), [centres, city.slug]);

  // Active centres before full ones; within each, nearest first when we know
  // where the visitor is, otherwise Sheet order.
  const results = useMemo(() => {
    const matching = cityCentres.filter((c) => matchesSearch(c, query));
    return [
      ...sortByDistance(matching.filter((c) => c.status !== 'full'), userLocation),
      ...sortByDistance(matching.filter((c) => c.status === 'full'), userLocation),
    ];
  }, [cityCentres, query, userLocation]);

  const sortNearMe = async () => {
    setLocating(true);
    setLocationNote('');
    try {
      setUserLocation(await requestLocation());
    } catch (error) {
      setLocationNote(locationMessages[error?.reason] || locationMessages.unavailable);
    } finally {
      setLocating(false);
    }
  };

  const anyDistances = Boolean(userLocation) && cityCentres.some(hasCoords);
  const otherCities = warmth.cities.filter((c) => c.slug !== city.slug);
  const dateRange = formatDateRange(warmth.dates.cityCollectionFrom, warmth.dates.collectionUntil);

  return (
    <MotionConfig reducedMotion="user">
      <main className="warmth-page">
        <Link to="/warmth" className="wm-back">
          <ArrowLeft size={16} aria-hidden="true" /> All cities
        </Link>

        <header className="wm-city-header">
          <span className="section-tag wm-tag">{warmth.title}</span>
          <h1 className="wm-title wm-title-city">{city.name}</h1>
          <p className="wm-intro">
            Drop off clean, wearable winter clothes at any centre below
            {dateRange ? `, ${dateRange}` : ''}.
            {warmth.dates.tentative ? ' Dates may change, so check each centre.' : ''}
          </p>
        </header>

        {userLocation && nearestKm !== undefined && !locationNote && (
          <div className="wm-notice" role="status">
            <Info size={18} aria-hidden="true" />
            <p>
              {city.name} is the nearest collection city to you (
              {formatDistance(nearestKm).replace(' away', '')} from its centre).
              {anyDistances ? ' Centres are sorted by distance.' : ''}
            </p>
          </div>
        )}
        {source === 'fallback' && <FallbackNotice />}

        <div className="wm-controls">
          <div className="wm-toolbar">
            <label className="wm-search">
              <span className="wm-sr-only">Search centres by name, area, address, landmark or pincode</span>
              <Search size={18} aria-hidden="true" className="wm-search-icon" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search area, landmark or pincode"
                autoComplete="off"
                enterKeyHint="search"
              />
            </label>
            <button
              type="button"
              className="wm-btn wm-btn-ghost"
              onClick={sortNearMe}
              disabled={locating}
              aria-busy={locating}
            >
              {locating ? (
                <LoaderCircle size={16} className="wm-spin" aria-hidden="true" />
              ) : (
                <LocateFixed size={16} aria-hidden="true" />
              )}
              {userLocation ? 'Update my location' : 'Sort by distance'}
            </button>
          </div>

          <div aria-live="polite">
            {locationNote && (
              <div className="wm-notice">
                <Info size={18} aria-hidden="true" />
                <p>{locationNote}</p>
              </div>
            )}
            {userLocation && !locationNote && status === 'ready' && cityCentres.length > 0 && !anyDistances && (
              <div className="wm-notice">
                <Info size={18} aria-hidden="true" />
                <p>These centres don't have map coordinates yet, so they can't be sorted by distance.</p>
              </div>
            )}
          </div>
        </div>

        <section aria-label={`Collection centres in ${city.name}`} aria-busy={status === 'loading'}>
          {status === 'loading' && (
            <div className="wm-card-list">
              <CentreCardSkeleton />
              <CentreCardSkeleton />
              <span className="wm-sr-only" role="status">Loading centres…</span>
            </div>
          )}

          {status === 'error' && <LoadError onRetry={retry} />}

          {status === 'ready' && cityCentres.length === 0 && (
            <div className="wm-empty">
              <MapPinOff size={28} aria-hidden="true" />
              <h2 className="wm-h2">Centres coming soon</h2>
              <p>
                Volunteers in {city.name} are still adding collection centres. Check back in a day,
                or share this page so friends can find it later.
              </p>
            </div>
          )}

          {status === 'ready' && cityCentres.length > 0 && (
            <>
              <p className="wm-result-count" role="status">
                {query.trim()
                  ? `${results.length} of ${cityCentres.length} centres match “${query.trim()}”`
                  : `${cityCentres.length} ${cityCentres.length === 1 ? 'centre' : 'centres'} in ${city.name}`}
              </p>
              {results.length === 0 ? (
                <div className="wm-empty">
                  <p>No centres match “{query.trim()}”.</p>
                  <button type="button" className="wm-btn wm-btn-ghost" onClick={() => setQuery('')}>
                    <X size={16} aria-hidden="true" /> Clear search
                  </button>
                </div>
              ) : (
                <Motion.div
                  className="wm-card-list"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35 }}
                >
                  {results.map(({ centre, km }) => (
                    <CentreCard
                      key={centre.id}
                      centre={centre}
                      cityName={city.name}
                      km={km}
                      today={today}
                    />
                  ))}
                </Motion.div>
              )}
            </>
          )}
        </section>

        <PickupCta cityName={city.name} />

        <section className="wm-section" aria-label="Share">
          <ShareBar
            title={`${warmth.title} — ${city.name}`}
            text={`${warmth.shareMessage.replace(/:$/, '')} in ${city.name}:`}
            path={`/warmth/${city.slug}`}
          />
        </section>

        <nav className="wm-section" aria-label="Other cities">
          <h2 className="wm-h2 wm-h2-small">Other cities</h2>
          <ul className="wm-city-chips">
            {otherCities.map((c) => (
              <li key={c.slug}>
                <Link to={`/warmth/${c.slug}`} className="wm-chip wm-chip-link">{c.name}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
    </MotionConfig>
  );
};

const WarmthCityPage = () => {
  const { city: param } = useParams();
  const location = useLocation();
  const city = findCity(param);

  if (!city) {
    const shown = String(param || '').slice(0, 40);
    return (
      <Navigate
        to="/warmth"
        replace
        state={{ notice: `We couldn't find a city called “${shown}”. Pick one from the list below.` }}
      />
    );
  }
  if (city.slug !== param) {
    // e.g. /warmth/bangalore or /warmth/Kolkata
    return <Navigate to={`/warmth/${city.slug}`} replace state={location.state} />;
  }
  // key resets search and location when moving between cities.
  return <CityView key={city.slug} city={city} />;
};

export default WarmthCityPage;
