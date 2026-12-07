-- Sending the sales that are already saved to Meta, without uploading a file again.
-- contact_enc: the SHA-256 match keys of one sale (phone, email, first and last name), as JSON, then AES-GCM encrypted with a key derived
-- from JWT_SECRET. Never raw numbers: a hash of a phone number can be guessed, so it is not stored readable either.
ALTER TABLE sales ADD COLUMN contact_enc TEXT;

-- Per client: sales up to this day were already sent to Meta by another tool, so this app does not send them again (YYYY-MM-DD).
ALTER TABLE capi_settings ADD COLUMN sent_elsewhere_until TEXT;
-- Or the owner confirmed that no other tool sends this client's sales to Meta.
ALTER TABLE capi_settings ADD COLUMN no_other_sender INTEGER NOT NULL DEFAULT 0;
