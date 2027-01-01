"use client";

import React, { useEffect, useState } from "react";
import { Eye, RotateCcw, Timer, Trophy } from "lucide-react";

interface SlidingPuzzleProps {
  imageUrl: string;
  initialBoard: number[];
  moveLimit: number;
  timeLimitSec: number;
  onComplete: (result: {
    solved: boolean;
    moves: number;
    timeTakenSeconds: number;
    score: number;
  }) => void;
}

function makeSolvableBoard(steps: number): number[] {
  const board = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  let emptyIdx = 8;
  let lastIdx = -1;
  for (let i = 0; i < steps; i++) {
    const r = Math.floor(emptyIdx / 3);
    const c = emptyIdx % 3;
    const neighbors: number[] = [];
    if (r > 0) neighbors.push(emptyIdx - 3);
    if (r < 2) neighbors.push(emptyIdx + 3);
    if (c > 0) neighbors.push(emptyIdx - 1);
    if (c < 2) neighbors.push(emptyIdx + 1);
    const candidates = neighbors.filter((n) => n !== lastIdx);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? neighbors[0];
    [board[emptyIdx], board[pick]] = [board[pick], board[emptyIdx]];
    lastIdx = emptyIdx;
    emptyIdx = pick;
  }
  if (board.every((v, idx) => v === idx)) {
    [board[7], board[8]] = [board[8], board[7]];
  }
  return board;
}

export default function SlidingPuzzle({
  imageUrl,
  initialBoard,
  moveLimit: defaultMoveLimit,
  timeLimitSec: defaultTimeLimit,
  onComplete,
}: SlidingPuzzleProps) {
  const [board, setBoard] = useState<number[]>(() =>
    Array.isArray(initialBoard) && initialBoard.length === 9
      ? initialBoard
      : makeSolvableBoard(12)
  );
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">(
    defaultMoveLimit >= 30 ? "easy" : defaultMoveLimit <= 10 ? "hard" : "medium"
  );
  const [moves, setMoves] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState<"won" | "lost" | null>(null);
  const [showRef, setShowRef] = useState(false);

  const activeMoveLimit =
    difficulty === "easy" ? 30 : difficulty === "hard" ? 10 : 20;
  const activeTimeLimit =
    difficulty === "easy" ? 180 : difficulty === "hard" ? 60 : defaultTimeLimit || 120;

  useEffect(() => {
    if (finished) return;
    const t = setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= activeTimeLimit) {
          setFinished("lost");
          onComplete({ solved: false, moves, timeTakenSeconds: next, score: 0 });
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [finished, activeTimeLimit, moves, onComplete]);

  const handleReset = (newDiff?: "easy" | "medium" | "hard") => {
    const d = newDiff || difficulty;
    if (newDiff) setDifficulty(newDiff);
    const steps = d === "easy" ? 8 : d === "hard" ? 9 : 14;
    setBoard(makeSolvableBoard(steps));
    setMoves(0);
    setElapsedSec(0);
    setFinished(null);
  };

  const canMove = (idx: number, emptyIdx: number) => {
    const r1 = Math.floor(idx / 3);
    const c1 = idx % 3;
    const r2 = Math.floor(emptyIdx / 3);
    const c2 = emptyIdx % 3;
    return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1;
  };

  const handleTileClick = (idx: number) => {
    if (finished) return;
    const emptyIdx = board.indexOf(8);
    if (!canMove(idx, emptyIdx)) return;

    const nextBoard = [...board];
    [nextBoard[idx], nextBoard[emptyIdx]] = [nextBoard[emptyIdx], nextBoard[idx]];
    const nextMoves = moves + 1;

    setBoard(nextBoard);
    setMoves(nextMoves);

    const isSolved = nextBoard.every((val, pos) => val === pos);
    if (isSolved) {
      setFinished("won");
      const score = Math.max(20, 100 - nextMoves * 2 + Math.max(0, activeTimeLimit - elapsedSec));
      onComplete({
        solved: true,
        moves: nextMoves,
        timeTakenSeconds: elapsedSec,
        score,
      });
      return;
    }

    if (nextMoves >= activeMoveLimit) {
      setFinished("lost");
      onComplete({
        solved: false,
        moves: nextMoves,
        timeTakenSeconds: elapsedSec,
        score: 0,
      });
    }
  };

  const timeLeft = Math.max(0, activeTimeLimit - elapsedSec);

  return (
    <div className="space-y-4">
      {/* Difficulty & Stats Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          {(["easy", "medium", "hard"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleReset(d)}
              className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer border transition ${
                difficulty === d
                  ? "bg-black text-white border-black"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {d} ({d === "easy" ? 30 : d === "hard" ? 10 : 20})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 font-bold text-slate-700">
          <span>
            Moves: <span className={moves >= activeMoveLimit - 3 ? "text-red-600" : "text-black"}>{moves}/{activeMoveLimit}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Timer size={13} />
            {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
          </span>
        </div>
      </div>

      {/* 3x3 Puzzle Board */}
      <div className="relative w-full max-w-[360px] mx-auto aspect-square rounded-2xl overflow-hidden border-2 border-zinc-900 bg-zinc-900 p-1 grid grid-cols-3 grid-rows-3 gap-1 shadow-lg select-none">
        {board.map((tileId, idx) => {
          if (tileId === 8 && finished !== "won") {
            return (
              <div
                key={`empty-${idx}`}
                className="rounded-lg bg-zinc-800/70 border border-dashed border-zinc-700"
              />
            );
          }

          const origRow = Math.floor(tileId / 3);
          const origCol = tileId % 3;
          const emptyIdx = board.indexOf(8);
          const movable = !finished && canMove(idx, emptyIdx);

          return (
            <button
              key={`tile-${tileId}`}
              type="button"
              onClick={() => handleTileClick(idx)}
              aria-label={`Tile ${tileId + 1}`}
              style={{
                backgroundImage: `url("${imageUrl}")`,
                backgroundSize: "300% 300%",
                backgroundPosition: `${origCol * 50}% ${origRow * 50}%`,
              }}
              className={`w-full h-full rounded-lg transition-transform ${
                movable
                  ? "cursor-pointer ring-1 ring-amber-400/70 hover:scale-[0.98]"
                  : "cursor-default"
              }`}
            />
          );
        })}

        {showRef && (
          <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center p-4 z-10">
            <img
              src={imageUrl}
              alt="Reference"
              className="max-h-full max-w-full object-contain rounded-xl"
            />
            <button
              type="button"
              onClick={() => setShowRef(false)}
              className="mt-2 px-3 py-1 rounded-full bg-white text-black text-xs font-bold cursor-pointer"
            >
              Back to Puzzle
            </button>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => setShowRef((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
        >
          <Eye size={13} />
          {showRef ? "Hide Reference" : "Peek Reference"}
        </button>
        <button
          type="button"
          onClick={() => handleReset()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800 cursor-pointer"
        >
          <RotateCcw size={13} />
          Reset Puzzle
        </button>
      </div>

      {finished === "won" && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-center text-xs font-bold text-emerald-900 flex items-center justify-center gap-2">
          <Trophy size={16} className="text-emerald-600" />
          Solved in {moves} moves ({elapsedSec}s)!
        </div>
      )}

      {finished === "lost" && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center text-xs font-bold text-amber-900">
          Out of moves or time — tap <strong>Reset Puzzle</strong> to try again, or view the reveal below!
        </div>
      )}
    </div>
  );
}
