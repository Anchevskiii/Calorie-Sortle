-- CreateTable
CREATE TABLE "seed_versions" (
    "version" INTEGER NOT NULL,
    "applied_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seed_versions_pkey" PRIMARY KEY ("version")
);
