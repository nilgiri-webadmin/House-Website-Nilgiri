import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Check, CircleCheck, LoaderCircle, LocateFixed } from 'lucide-react';
import client from '../api/client';
import { warmth } from '../data/warmth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { findCity, requestLocation, todayIST } from '../lib/warmth';
import './WarmthPage.css';
import './WarmthHostPage.css';

const locationErrors = {
  denied: "Location access is turned off in your browser. That's fine, you can skip this.",
  unsupported: "This browser can't share your location. That's fine, you can skip this.",
};

// Label, control, hint and error, tied together for screen readers.
const Field = ({ name, label, hint, error, optional, wide, children }) => {
  const described = [hint && `wh-${name}-hint`, error && `wh-${name}-error`].filter(Boolean).join(' ');
  return (
    <div className={`wh-field ${wide ? 'wh-wide' : ''}`}>
      <label htmlFor={`wh-${name}`}>
        {label}
        {optional && <span className="wh-optional"> (optional)</span>}
      </label>
      {React.cloneElement(children, {
        id: `wh-${name}`,
        name,
        required: !optional,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': described || undefined,
      })}
      {hint && <p id={`wh-${name}-hint`} className="wh-hint">{hint}</p>}
      {error && <p id={`wh-${name}-error`} className="wh-error">{error}</p>}
    </div>
  );
};

const WarmthHostPage = () => {
  useDocumentTitle('Host a collection centre | Project Warmth');
  const [params] = useSearchParams();
  const startCity = findCity(params.get('city'))?.slug || '';
  const today = todayIST();
  const { cityCollectionFrom, collectionUntil } = warmth.dates;

  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [sentCity, setSentCity] = useState(null);
  const [point, setPoint] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState('');
  const formRef = useRef(null);
  const doneRef = useRef(null);

  useEffect(() => {
    if (!sentCity) return;
    window.scrollTo(0, 0);
    doneRef.current?.focus();
  }, [sentCity]);

  // After a rejected submission, take the person to the first field to fix.
  useEffect(() => {
    if (Object.keys(fieldErrors).length > 0) {
      formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
    }
  }, [fieldErrors]);

  const addLocation = async () => {
    setLocating(true);
    setLocationNote('');
    try {
      setPoint(await requestLocation());
    } catch (err) {
      setLocationNote(locationErrors[err?.reason] || "We couldn't get your location. Try again, or skip this.");
    } finally {
      setLocating(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    const offer = {
      ...Object.fromEntries(data),
      showContact: data.has('showContact'),
      consent: data.has('consent'),
      lat: point?.lat,
      lng: point?.lng,
    };

    setSending(true);
    setError('');
    setFieldErrors({});
    try {
      await client.post('/warmth/hosts', offer, { timeout: 30000 });
      setSentCity(findCity(offer.city));
    } catch (err) {
      const reply = err.response?.data;
      setError(reply?.error || "We couldn't send your offer. Check your connection and try again.");
      setFieldErrors(reply?.fields || {});
    } finally {
      setSending(false);
    }
  };

  const back = (
    <Link to="/warmth" className="wm-back">
      <ArrowLeft size={16} aria-hidden="true" /> {warmth.title}
    </Link>
  );

  if (sentCity) {
    return (
      <main className="warmth-page">
        {back}
        <section className="wm-empty wh-done">
          <CircleCheck size={36} aria-hidden="true" />
          <h1 className="wm-h2" tabIndex={-1} ref={doneRef}>Thank you, we have your offer</h1>
          <p>
            The team will review it and may call you to confirm the details. Your place is listed only
            if it is approved. It will then appear on the {sentCity.name} page.
          </p>
          <Link to={`/warmth/${sentCity.slug}`} className="wm-btn wm-btn-primary">
            See the {sentCity.name} page
          </Link>
        </section>
      </main>
    );
  }

  if (!warmth.acceptHosts) {
    return (
      <main className="warmth-page">
        {back}
        <section className="wm-empty">
          <h1 className="wm-h2">We're no longer taking new centres</h1>
          <p>Thank you for wanting to help. You can still drop off clothes at a centre near you.</p>
          <Link to="/warmth" className="wm-btn wm-btn-primary">Find a centre</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="warmth-page">
      {back}
      <header className="wm-city-header">
        <span className="section-tag wm-tag">{warmth.title}</span>
        <h1 className="wm-title wh-title">Host a centre</h1>
        <p className="wm-intro">
          Offer your home, housing society or another place where people can drop off winter clothes.
          The team reviews every offer before it is listed.
        </p>
      </header>

      <form className="wh-form" onSubmit={submit} ref={formRef}>
        <fieldset>
          <legend>The place</legend>
          <Field name="city" label="City" error={fieldErrors.city}>
            <select defaultValue={startCity}>
              <option value="" disabled>Choose a city</option>
              {warmth.cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </Field>
          <Field name="placeType" label="Kind of place" error={fieldErrors.placeType}>
            <select defaultValue="">
              <option value="" disabled>Choose one</option>
              <option value="home">Home</option>
              <option value="society">Housing society</option>
              <option value="other">Other (shop, office, hall…)</option>
            </select>
          </Field>
          <Field
            name="centreName"
            label="Name donors will look for"
            hint="For example: Green View Apartments, main gate"
            error={fieldErrors.centreName}
            wide
          >
            <input type="text" maxLength={120} autoComplete="off" />
          </Field>
          <Field
            name="address"
            label="Address"
            hint="Shown on the website if approved. For a home, you can leave out the flat number."
            error={fieldErrors.address}
            wide
          >
            <textarea rows={3} maxLength={300} autoComplete="street-address" />
          </Field>
          <Field name="area" label="Area" error={fieldErrors.area}>
            <input type="text" maxLength={100} autoComplete="off" />
          </Field>
          <Field name="pincode" label="Pincode" error={fieldErrors.pincode}>
            <input
              type="text"
              inputMode="numeric"
              pattern="[1-9][0-9]{5}"
              maxLength={6}
              title="6-digit pincode"
              autoComplete="postal-code"
            />
          </Field>
          <Field name="landmark" label="Landmark" error={fieldErrors.landmark} optional wide>
            <input type="text" maxLength={150} autoComplete="off" />
          </Field>

          <div className="wh-field wh-wide">
            <span className="wh-label">Exact location<span className="wh-optional"> (optional)</span></span>
            <button
              type="button"
              className="wm-btn wm-btn-ghost"
              onClick={addLocation}
              disabled={locating}
              aria-busy={locating}
              aria-describedby="wh-location-hint"
            >
              {locating ? (
                <LoaderCircle size={16} className="wm-spin" aria-hidden="true" />
              ) : point ? (
                <Check size={16} aria-hidden="true" />
              ) : (
                <LocateFixed size={16} aria-hidden="true" />
              )}
              {point ? 'Location added. Update it' : "I'm at the place now, use my location"}
            </button>
            <p id="wh-location-hint" className="wh-hint">
              Helps donors get directions. It is shown on the website if approved.
            </p>
            <div aria-live="polite">
              {locationNote && <p className="wh-hint">{locationNote}</p>}
              {point && (
                <button type="button" className="wh-link" onClick={() => setPoint(null)}>
                  Remove location
                </button>
              )}
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend>When donors can come</legend>
          <Field name="openFrom" label="First day" error={fieldErrors.openFrom}>
            <input type="date" defaultValue={cityCollectionFrom > today ? cityCollectionFrom : today} />
          </Field>
          <Field name="openTo" label="Last day" error={fieldErrors.openTo}>
            <input type="date" min={today} defaultValue={collectionUntil >= today ? collectionUntil : ''} />
          </Field>
          <Field name="timings" label="Hours" hint="For example: 10 am – 6 pm" error={fieldErrors.timings} wide>
            <input type="text" maxLength={80} autoComplete="off" />
          </Field>
          <Field
            name="notes"
            label="Anything donors should know"
            hint="For example: leave bags with the guard"
            error={fieldErrors.notes}
            optional
            wide
          >
            <input type="text" maxLength={300} autoComplete="off" />
          </Field>
        </fieldset>

        <fieldset>
          <legend>Your details</legend>
          <Field name="contactName" label="Your name" error={fieldErrors.contactName}>
            <input type="text" maxLength={80} autoComplete="name" />
          </Field>
          <Field
            name="contactPhone"
            label="Mobile number"
            hint="So the team can reach you"
            error={fieldErrors.contactPhone}
          >
            <input type="tel" inputMode="tel" maxLength={20} autoComplete="tel" />
          </Field>

          <label className="wh-check wh-wide">
            <input type="checkbox" name="showContact" />
            <span>
              Also show my name and mobile number on the website, so donors can call me
              <span className="wh-optional"> (optional)</span>
            </span>
          </label>
          <label className="wh-check wh-wide">
            <input
              type="checkbox"
              name="consent"
              required
              aria-invalid={fieldErrors.consent ? true : undefined}
              aria-describedby={fieldErrors.consent ? 'wh-consent-error' : undefined}
            />
            <span>
              I'm allowed to offer this place. If it is approved, its name, address, dates and hours can be
              shown publicly on this website.
            </span>
          </label>
          {fieldErrors.consent && (
            <p id="wh-consent-error" className="wh-error wh-wide">{fieldErrors.consent}</p>
          )}
        </fieldset>

        {/* Hidden from people; bots tend to fill it in. */}
        <div className="wh-trap" aria-hidden="true">
          <label>Website <input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
        </div>

        <div role="alert">
          {error && (
            <div className="wm-notice wm-notice-error">
              <AlertTriangle size={18} aria-hidden="true" />
              <p>{error}</p>
            </div>
          )}
        </div>
        <button type="submit" className="wm-btn wm-btn-primary wm-btn-lg" disabled={sending} aria-busy={sending}>
          {sending && <LoaderCircle size={18} className="wm-spin" aria-hidden="true" />}
          {sending ? 'Sending…' : 'Send for review'}
        </button>
      </form>
    </main>
  );
};

export default WarmthHostPage;
