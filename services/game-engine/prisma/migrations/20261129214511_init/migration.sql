-- CreateEnum
CREATE TYPE "game_mode" AS ENUM ('classic', 'timed', 'daily');

-- CreateEnum
CREATE TYPE "game_status" AS ENUM ('active', 'finished', 'abandoned');

-- CreateEnum
CREATE TYPE "difficulty" AS ENUM ('easy', 'medium', 'hard');

-- CreateTable
CREATE TABLE "games" (
    "id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "mode" "game_mode" NOT NULL,
    "criteria" TEXT[],
    "status" "game_status" NOT NULL DEFAULT 'active',
    "score" INTEGER NOT NULL DEFAULT 0,
    "lives" INTEGER,
    "current_round" INTEGER NOT NULL DEFAULT 1,
    "rounds_played" INTEGER NOT NULL DEFAULT 0,
    "daily_date" DATE,
    "settings" JSONB NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3),
    "reported" BOOLEAN NOT NULL DEFAULT false,
    "report_attempts" INTEGER NOT NULL DEFAULT 0,
    "report_error" TEXT,

    CONSTRAINT "games_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rounds" (
    "id" SERIAL NOT NULL,
    "game_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "criterion" TEXT NOT NULL,
    "difficulty" "difficulty" NOT NULL,
    "foods" JSONB NOT NULL,
    "correct_order" INTEGER[],
    "submitted_order" INTEGER[],
    "points" INTEGER,
    "correct_positions" INTEGER,
    "answered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_challenges" (
    "date" DATE NOT NULL,
    "rounds" JSONB NOT NULL,
    "is_manual" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_challenges_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE "settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "round_size" INTEGER NOT NULL,
    "lives" INTEGER NOT NULL,
    "timed_seconds" INTEGER NOT NULL,
    "difficulty_step" INTEGER NOT NULL,
    "points_fully_correct" INTEGER NOT NULL,
    "points_per_correct_position" INTEGER NOT NULL,
    "multiplier_easy" DOUBLE PRECISION NOT NULL,
    "multiplier_medium" DOUBLE PRECISION NOT NULL,
    "multiplier_hard" DOUBLE PRECISION NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "games_user_id_status_idx" ON "games"("user_id", "status");

-- CreateIndex
CREATE INDEX "games_status_mode_ends_at_idx" ON "games"("status", "mode", "ends_at");

-- CreateIndex
CREATE INDEX "games_status_reported_idx" ON "games"("status", "reported");

-- CreateIndex
CREATE UNIQUE INDEX "games_user_id_daily_date_key" ON "games"("user_id", "daily_date");

-- CreateIndex
CREATE UNIQUE INDEX "rounds_game_id_number_key" ON "rounds"("game_id", "number");

-- AddForeignKey
ALTER TABLE "rounds" ADD CONSTRAINT "rounds_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;
