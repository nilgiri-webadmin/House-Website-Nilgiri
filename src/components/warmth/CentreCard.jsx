import React from 'react';
import {
  CalendarDays,
  Clock,
  Home,
  Landmark,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  User,
} from 'lucide-react';
import {
  directionsUrl,
  formatDateRange,
  formatDay,
  formatDistance,
  normalisePhone,
} from '../../lib/warmth';

// Every field is rendered as text; nothing from the Sheet is treated as HTML.
const CentreCard = ({ centre, cityName, km, today }) => {
  const title = centre.name || centre.address;
  const showAddress = centre.name && centre.address;
  const phone = centre.pocPhone ? normalisePhone(centre.pocPhone) : null;
  const dates = formatDateRange(centre.openFrom, centre.openTo);
  const notOpenYet = centre.openFrom && today && centre.openFrom > today;
  const who = centre.pocName || 'the volunteer';
  const titleId = `wm-centre-${centre.id}`;

  return (
    <article className="wm-card" aria-labelledby={titleId}>
      <div className="wm-card-head">
        <h3 id={titleId} className="wm-card-title">{title}</h3>
        {km !== null && km !== undefined && <span className="wm-distance">{formatDistance(km)}</span>}
      </div>

      {(centre.status === 'full' || notOpenYet || centre.acceptsPickup) && (
        <ul className="wm-badges" aria-label="Status">
          {centre.status === 'full' && <li className="wm-badge wm-badge-full">Full</li>}
          {notOpenYet && <li className="wm-badge wm-badge-soon">Opens {formatDay(centre.openFrom)}</li>}
          {centre.acceptsPickup && (
            <li className="wm-badge wm-badge-pickup">
              <Home size={12} aria-hidden="true" /> Accepts pickup requests
            </li>
          )}
        </ul>
      )}

      <dl className="wm-card-details">
        {(centre.area || showAddress) && (
          <div className="wm-detail">
            <dt><MapPin size={15} aria-hidden="true" /><span className="wm-sr-only">Address</span></dt>
            <dd>
              {centre.area && <strong>{centre.area}</strong>}
              {centre.area && showAddress && <br />}
              {showAddress && centre.address}
              {centre.pincode && ` – ${centre.pincode}`}
            </dd>
          </div>
        )}
        {centre.landmark && (
          <div className="wm-detail">
            <dt><Landmark size={15} aria-hidden="true" /><span className="wm-sr-only">Landmark</span></dt>
            <dd>{centre.landmark}</dd>
          </div>
        )}
        {dates && (
          <div className="wm-detail">
            <dt><CalendarDays size={15} aria-hidden="true" /><span className="wm-sr-only">Dates</span></dt>
            <dd>{dates}</dd>
          </div>
        )}
        {centre.timings && (
          <div className="wm-detail">
            <dt><Clock size={15} aria-hidden="true" /><span className="wm-sr-only">Timings</span></dt>
            <dd>{centre.timings}</dd>
          </div>
        )}
        {centre.pocName && (
          <div className="wm-detail">
            <dt><User size={15} aria-hidden="true" /><span className="wm-sr-only">Contact person</span></dt>
            <dd>{centre.pocName}</dd>
          </div>
        )}
      </dl>

      {centre.notes && <p className="wm-card-notes">{centre.notes}</p>}

      <div className="wm-card-actions">
        <a
          href={directionsUrl(centre, cityName)}
          target="_blank"
          rel="noopener noreferrer"
          className="wm-btn wm-btn-primary"
          aria-label={`Directions to ${title} (opens Google Maps)`}
        >
          <Navigation size={16} aria-hidden="true" /> Directions
        </a>
        {phone && (
          <a href={`tel:${phone.tel}`} className="wm-btn wm-btn-ghost" aria-label={`Call ${who}`}>
            <Phone size={16} aria-hidden="true" /> Call
          </a>
        )}
        {phone?.wa && (
          <a
            href={`https://wa.me/${phone.wa}`}
            target="_blank"
            rel="noopener noreferrer"
            className="wm-btn wm-btn-ghost"
            aria-label={`WhatsApp ${who} (opens WhatsApp)`}
          >
            <MessageCircle size={16} aria-hidden="true" /> WhatsApp
          </a>
        )}
      </div>
    </article>
  );
};

export const CentreCardSkeleton = () => (
  <div className="wm-card wm-skeleton-card" aria-hidden="true">
    <span className="wm-skel wm-skel-title" />
    <span className="wm-skel wm-skel-line" />
    <span className="wm-skel wm-skel-line wm-skel-short" />
    <span className="wm-skel wm-skel-btn" />
  </div>
);

export default CentreCard;
