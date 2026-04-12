/// <reference path="../node_modules/nakama-runtime/index.d.ts" />

const matchInit: nkruntime.MatchInitFunction = function (
  ctx,
  logger,
  nk,
  params,
) {
  logger.info("TicTacToe match initialized");

  const state: nkruntime.MatchState = {
    gameState: {
      board: Array(9).fill(null), // @ts-ignore
      currentPlayer: "",
      players: {},
      winner: null,
      isDraw: false,
      gameOver: false,
      moveCount: 0,
    } as GameState,
    presence: [],
  };

  return {
    state,
    tickRate: 1,
    label: MATCH_LABEL,
  };
};

const matchJoinAttempt: nkruntime.MatchJoinAttemptFunction = function (
  ctx,
  logger,
  nk,
  dispatcher,
  tick,
  state,
  presence,
  metadata,
) {
  const presences = (state as any).presence || [];
  if (presences.length >= 2) {
    return { state, accept: false, rejectMessage: "Match is full" };
  }
  return { state, accept: true };
};

const matchJoin: nkruntime.MatchJoinFunction = function (
  ctx,
  logger,
  nk,
  dispatcher,
  tick,
  state,
  presences,
) {
  const currentPresences: nkruntime.Presence[] = (state as any).presence || [];

  presences.forEach((p) => {
    currentPresences.push(p);
    logger.info(`Player joined: ${p.username} (${p.userId})`);
  });

  let gameState = (state as any).gameState as GameState;

  // Second player joined → Initialize game
  if (currentPresences.length === 2 && !gameState) {
    const players: Player[] = currentPresences.map((p, i) => ({
      userId: p.userId,
      username: p.username,
      symbol: i === 0 ? "X" : "O",
    }));

    gameState = createInitialGameState(players);
    (state as any).gameState = gameState;

    dispatcher.broadcastMessage(OpCode.GAME_STATE, JSON.stringify(gameState));
    dispatcher.broadcastMessage(
      OpCode.PLAYER_JOINED,
      JSON.stringify({ players }),
    );

    logger.info("Game fully started with both players");
  }
  // Player joined late or reconnected → Send current state only to them
  else if (gameState) {
    dispatcher.broadcastMessage(
      OpCode.GAME_STATE,
      JSON.stringify(gameState),
      presences, // send ONLY to the new/reconnected player(s)
    );

    logger.info(`Sent current game state to ${presences.length} player(s)`);
  }

  return { state };
};

const matchLeave: nkruntime.MatchLeaveFunction = function (
  ctx,
  logger,
  nk,
  dispatcher,
  tick,
  state,
  presences,
) {
  const currentPresences: nkruntime.Presence[] = (state as any).presence || [];
  const gameState = (state as any).gameState as GameState;

  presences.forEach((p) => {
    const idx = currentPresences.findIndex((pr) => pr.userId === p.userId); // @ts-ignore
    if (idx !== -1) currentPresences.splice(idx, 1);
  });

  if (currentPresences.length < 2 && gameState && !gameState.gameOver) {
    gameState.gameOver = true;
    dispatcher.broadcastMessage(
      OpCode.GAME_OVER,
      JSON.stringify({ reason: "opponent_left" }),
    );
  }

  return { state };
};

const matchLoop: nkruntime.MatchLoopFunction = function (
  ctx,
  logger,
  nk,
  dispatcher,
  tick,
  state,
  messages,
) {
  const gameState = (state as any).gameState as GameState;

  messages.forEach((msg) => {
    if (msg.opCode === OpCode.MOVE) {
      try {
        const { position } = JSON.parse(msg.data);
        const success = makeMove(gameState, msg.sender.userId, position);

        if (success) {
          dispatcher.broadcastMessage(
            OpCode.GAME_STATE,
            JSON.stringify(gameState),
          );

          if (gameState.gameOver) {
            dispatcher.broadcastMessage(
              OpCode.GAME_OVER,
              JSON.stringify({
                winner: gameState.winner,
                isDraw: gameState.isDraw,
              }),
            );
          }
        } else {
          dispatcher.broadcastMessage(
            OpCode.ERROR,
            JSON.stringify({ msg: "Invalid move" }),
            [msg.sender],
          );
        }
      } catch (e) {
        logger.error("Failed to process move");
      }
    }
  });

  return { state };
};

const matchTerminate: nkruntime.MatchTerminateFunction = function (
  ctx,
  logger,
  nk,
  dispatcher,
  tick,
  state,
  graceSeconds,
) {
  logger.info("TicTacToe match terminated");
  return { state };
};

const matchSignal = function (
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  tick: number,
  state: nkruntime.MatchState,
  data: string,
) {
  logger.debug("Match signal received: " + data);
  return { state, data: "Signal received: " + data };
};
