-- An account carries the email its sign-in gave (kanevas-connexion-publique, AD-connexion-4).
-- Nullable: existing accounts have none until their next sign-in; never shown by any screen.
ALTER TABLE comptes ADD COLUMN email TEXT;
CREATE UNIQUE INDEX comptes_email ON comptes(email) WHERE email IS NOT NULL;
