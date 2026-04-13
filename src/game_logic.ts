function makeMove(
  state: GameState,
  userId: string,
  position: number,
): boolean {
  // Find player without Object.values
  let currentPlayerSymbol: "X" | "O" | null = null;
  for (const key in state.players) {
    if (state.players[key].userId === userId) {
      currentPlayerSymbol = state.players[key].symbol;
      break;
    }
  }
  if (!currentPlayerSymbol) return false;

  if (state.currentPlayer !== userId) return false;
  if (!isValidMove(state.board, position)) return false;

  state.board[position] = currentPlayerSymbol;
  state.moveCount++;

  const winner = checkWinner(state.board);
  if (winner) {
    state.winner = winner; // winner is the symbol "X" or "O"
    state.gameOver = true;
    return true;
  }

  if (isBoardFull(state.board)) {
    state.isDraw = true;
    state.gameOver = true;
    return true;
  }

  // Switch turn - find the other player
  for (const key in state.players) {
    if (state.players[key].userId !== userId) {
      state.currentPlayer = state.players[key].userId;
      break;
    }
  }

  return true;
}

function createInitialGameState(players: Player[]): GameState {
  const firstPlayer = players[0];
  const playerMap: Record<string, Player> = {};

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    playerMap[p.userId] = p;
  }

  return {
    board: Array(9).fill(null),// @ts-ignore
    currentPlayer: firstPlayer.userId,
    players: playerMap,
    winner: null,
    isDraw: false,
    gameOver: false,
    moveCount: 0,
  };
}

function resetGameState(state: GameState): GameState {
  const players: Player[] = [];
  let firstPlayerId = "";

  for (const userId in state.players) {
    const player = state.players[userId];
    players.push(player);
    if (player.symbol === "X") {
      firstPlayerId = player.userId;
    }
  }

  if (!firstPlayerId && players.length > 0) {
    firstPlayerId = players[0].userId;
  }

  return {
    board: Array(9).fill(null), // @ts-ignore
    currentPlayer: firstPlayerId,
    players: state.players,
    winner: null,
    isDraw: false,
    gameOver: false,
    moveCount: 0,
  };
}
