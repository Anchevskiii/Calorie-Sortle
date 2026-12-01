CREATE TYPE "game_mode" AS ENUM ('classic', 'timed', 'daily');

CREATE TABLE "results" (
    "id" UUID NOT NULL,
    "game_id" UUID NOT NULL,
    "user_id" VARCHAR(64) NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "mode" "game_mode" NOT NULL,
    "score" INTEGER NOT NULL CHECK ("score" >= 0),
    "played_at" TIMESTAMPTZ(3) NOT NULL,
    "challenge_date" DATE,
    "submission_hash" CHAR(64) NOT NULL,
    CONSTRAINT "results_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "results_challenge_date_check" CHECK (("mode" = 'daily') = ("challenge_date" IS NOT NULL))
);

CREATE UNIQUE INDEX "results_game_id_key" ON "results"("game_id");

CREATE TABLE "result_rounds" (
    "result_id" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "criterion" TEXT NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "shown_food_ids" INTEGER[] NOT NULL,
    "misplaced_food_ids" INTEGER[] NOT NULL,
    CONSTRAINT "result_rounds_pkey" PRIMARY KEY ("result_id", "position"),
    CONSTRAINT "result_rounds_result_id_fkey" FOREIGN KEY ("result_id")
        REFERENCES "results"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "seed_versions" (
    "version" INTEGER NOT NULL,
    "applied_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "seed_versions_pkey" PRIMARY KEY ("version")
);
