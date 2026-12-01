CREATE TABLE invitations (
    id UUID PRIMARY KEY,
    code_hash CHAR(64) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    consumed_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ
);

CREATE INDEX invitations_available_idx ON invitations (id)
WHERE consumed_at IS NULL AND revoked_at IS NULL;
