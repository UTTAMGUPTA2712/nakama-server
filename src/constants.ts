const MATCH_LABEL = "tictactoe";

enum OpCode {
  MOVE = 1,
  GAME_STATE = 2,
  GAME_OVER = 3,
  PLAYER_JOINED = 4,
  PLAYER_LEFT = 5,
  RESTART = 6,
  SYNC_STATE = 7,
  ERROR = 99,
}

const MAX_PLAYERS = 2;
const TICK_RATE = 5;

const STATS_COLLECTION = "ttt_stats";
const HISTORY_COLLECTION = "ttt_history";
const SUMMARY_KEY = "summary";
const LEADERBOARD_ID = "ttt_wins";
