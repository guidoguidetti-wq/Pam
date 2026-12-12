-- CreateTable (solo additiva)
CREATE TABLE "impostazioni_email_reminder" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "attivo" BOOLEAN NOT NULL DEFAULT false,
    "intervallo_ore" INTEGER NOT NULL DEFAULT 24,
    "destinatari" TEXT NOT NULL DEFAULT '',
    "ultimo_invio" TIMESTAMPTZ,
    "ultimo_esito" TEXT,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "impostazioni_email_reminder_pkey" PRIMARY KEY ("id")
);
