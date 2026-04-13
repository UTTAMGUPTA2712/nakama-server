interface Player {
  userId: string;
  username: string;
  symbol: "X" | "O";
}

interface GameState {
  board: (string | null)[]; // 9 positions
  currentPlayer: string;    // userId whose turn it is
  players: Record<string, Player>;
  winner: string | null;
  isDraw: boolean;
  gameOver: boolean;
  moveCount: number;
  timedMode?: boolean;
  timeLeft?: number;        // for bonus timed mode
}

interface MatchState {
  gameState: GameState;
  presence: nkruntime.Presence[];
  started: boolean;
  resultPersisted: boolean;
}

interface PlayerSummary {
  wins: number;
  losses: number;
  draws: number;
  lastWinAt: number | null;
}

interface MatchHistoryRecord {
  matchId: string;
  playedAt: number;
  result: "win" | "loss" | "draw";
  opponentId: string | null;
  opponentUsername: string | null;
}
