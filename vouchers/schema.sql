CREATE TABLE IF NOT EXISTS vouchers (
  checkout_id text PRIMARY KEY,
  payment_intent text NOT NULL UNIQUE,
  code text NOT NULL UNIQUE,
  offer_id text NOT NULL,
  intro_count integer NOT NULL CHECK (intro_count >= 0),
  standard_count integer NOT NULL CHECK (standard_count >= 0),
  issued_at timestamptz NOT NULL,
  valid_through date NOT NULL,
  delivery_started_at timestamptz NOT NULL DEFAULT now(),
  delivery_id text
);

CREATE TABLE IF NOT EXISTS voucher_refunds (
  payment_intent text PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS voucher_redemptions (
  booking_id text PRIMARY KEY,
  code text NOT NULL REFERENCES vouchers (code),
  session_type text NOT NULL CHECK (session_type IN ('kennenlernen', 'sitzung'))
);

-- Preserve eligibility at checkout. Ordinary introductory vouchers have the same offer ID.
ALTER TABLE vouchers ADD COLUMN IF NOT EXISTS christmas_bonus_eligible boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS voucher_bonuses (
  intro_booking_id text PRIMARY KEY REFERENCES voucher_redemptions (booking_id),
  code text NOT NULL UNIQUE,
  attendee_hash text NOT NULL,
  attended_at timestamptz NOT NULL,
  delivery_started_at timestamptz NOT NULL DEFAULT now(),
  delivery_id text,
  follow_up_booking_id text UNIQUE,
  booked_at timestamptz,
  CHECK ((follow_up_booking_id IS NULL) = (booked_at IS NULL)),
  CHECK (follow_up_booking_id <> intro_booking_id),
  CHECK (booked_at >= attended_at AND
    (booked_at AT TIME ZONE 'Europe/Berlin')::date <= (attended_at AT TIME ZONE 'Europe/Berlin')::date + 30)
);

-- Run before manually confirming a new Cal.com request.
CREATE OR REPLACE FUNCTION reserve_voucher_session(v_code text, v_session text, v_booking text)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE
  voucher vouchers%ROWTYPE;
  allowance integer;
BEGIN
  -- Serialize the two kinds of redemption for a given booking.
  PERFORM pg_advisory_xact_lock(hashtextextended(v_booking, 0));
  IF EXISTS (SELECT 1 FROM voucher_bonuses WHERE follow_up_booking_id = v_booking) THEN RETURN false; END IF;
  SELECT * INTO voucher FROM vouchers WHERE code = v_code FOR UPDATE;
  IF NOT FOUND OR voucher.valid_through < (now() AT TIME ZONE 'Europe/Berlin')::date
    OR EXISTS (SELECT 1 FROM voucher_refunds WHERE payment_intent = voucher.payment_intent)
    THEN RETURN false;
  END IF;
  IF EXISTS (SELECT 1 FROM voucher_redemptions WHERE booking_id = v_booking) THEN
    RETURN EXISTS (SELECT 1 FROM voucher_redemptions WHERE booking_id = v_booking AND code = v_code AND session_type = v_session);
  END IF;
  allowance := CASE v_session WHEN 'kennenlernen' THEN voucher.intro_count WHEN 'sitzung' THEN voucher.standard_count ELSE 0 END;
  IF (SELECT count(*) FROM voucher_redemptions WHERE code = v_code AND session_type = v_session) >= allowance
    THEN RETURN false;
  END IF;
  INSERT INTO voucher_redemptions (booking_id, code, session_type)
    VALUES (v_booking, v_code, v_session) ON CONFLICT DO NOTHING;
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION reserve_voucher_bonus(v_code text, v_hash text, v_booking text, v_booked_at timestamptz)
RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(v_booking, 0));
  UPDATE voucher_bonuses b SET follow_up_booking_id = v_booking, booked_at = v_booked_at
  FROM voucher_redemptions r JOIN vouchers v ON v.code = r.code
  WHERE r.booking_id = b.intro_booking_id AND b.code = v_code AND b.attendee_hash = v_hash
    AND b.delivery_id IS NOT NULL AND b.attended_at <= v_booked_at
    AND (v_booked_at AT TIME ZONE 'Europe/Berlin')::date <= (b.attended_at AT TIME ZONE 'Europe/Berlin')::date + 30
    AND (b.follow_up_booking_id IS NULL OR (b.follow_up_booking_id = v_booking AND b.booked_at = v_booked_at))
    AND NOT EXISTS (SELECT 1 FROM voucher_redemptions WHERE booking_id = v_booking)
    AND NOT EXISTS (SELECT 1 FROM voucher_refunds WHERE payment_intent = v.payment_intent);
  RETURN FOUND;
END;
$$;

-- Keep a rejection tombstone so a delayed request cannot reclaim the voucher.
CREATE TABLE IF NOT EXISTS voucher_cal_requests (
  uid text PRIMARY KEY,
  rejected boolean NOT NULL DEFAULT false,
  notice_id text
);
ALTER TABLE voucher_cal_requests ADD COLUMN IF NOT EXISTS auto_decline boolean NOT NULL DEFAULT false;
ALTER TABLE voucher_cal_requests ADD COLUMN IF NOT EXISTS decline_reason text,
  ADD COLUMN IF NOT EXISTS received_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE IF NOT EXISTS cal_confirmation_delivery (
  uid text NOT NULL,
  recipient_hash text NOT NULL,
  sent boolean NOT NULL DEFAULT false,
  PRIMARY KEY (uid, recipient_hash)
);

CREATE TABLE IF NOT EXISTS voucher_attendance_requests (
  booking_id text PRIMARY KEY,
  attendee_email text NOT NULL,
  attendee_name text NOT NULL,
  ends_at timestamptz NOT NULL
);

-- A slot is allocated before redirecting to Stripe. Only an expired checkout frees it.
CREATE TABLE IF NOT EXISTS voucher_christmas_checkouts (
  checkout_id text PRIMARY KEY,
  buyer_hash text NOT NULL,
  slot smallint NOT NULL CHECK (slot BETWEEN 1 AND 5),
  expires_at timestamptz NOT NULL,
  UNIQUE (buyer_hash, slot)
);
