-- Solo modifiche additive

-- Ora fissa di invio dell'email promemoria (Europe/Rome)
ALTER TABLE "impostazioni_email_reminder" ADD COLUMN "ora_invio" INTEGER NOT NULL DEFAULT 8;

-- Scadenziari
CREATE TABLE "scadenziario" (
    "id" SERIAL NOT NULL,
    "tipo" VARCHAR(30) NOT NULL,
    "nome" VARCHAR(200) NOT NULL,
    "periodo_da" DATE,
    "periodo_a" DATE,
    "avvisi" TEXT,
    "file_nome" VARCHAR(500),
    "file_url" TEXT,
    "file_key" TEXT,
    "email_attiva" BOOLEAN NOT NULL DEFAULT false,
    "ora_invio" INTEGER NOT NULL DEFAULT 18,
    "destinatari" TEXT NOT NULL DEFAULT '',
    "ultima_data_notificata" DATE,
    "ultimo_invio" TIMESTAMPTZ,
    "ultimo_esito" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scadenziario_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "scadenza_categoria" (
    "id" SERIAL NOT NULL,
    "scadenziario_id" INTEGER NOT NULL,
    "nome" VARCHAR(100) NOT NULL,
    "colore" VARCHAR(7) NOT NULL DEFAULT '#6b7280',
    "attiva" BOOLEAN NOT NULL DEFAULT true,
    "ordine" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "scadenza_categoria_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "scadenza" (
    "id" SERIAL NOT NULL,
    "categoria_id" INTEGER NOT NULL,
    "data" DATE NOT NULL,

    CONSTRAINT "scadenza_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "scadenziario_tipo_idx" ON "scadenziario"("tipo");
CREATE INDEX "scadenza_categoria_scadenziario_id_idx" ON "scadenza_categoria"("scadenziario_id");
CREATE INDEX "scadenza_data_idx" ON "scadenza"("data");
CREATE UNIQUE INDEX "scadenza_categoria_id_data_key" ON "scadenza"("categoria_id", "data");

ALTER TABLE "scadenza_categoria" ADD CONSTRAINT "scadenza_categoria_scadenziario_id_fkey" FOREIGN KEY ("scadenziario_id") REFERENCES "scadenziario"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "scadenza" ADD CONSTRAINT "scadenza_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "scadenza_categoria"("id") ON DELETE CASCADE ON UPDATE CASCADE;
