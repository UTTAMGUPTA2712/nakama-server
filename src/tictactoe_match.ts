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
    started: false,
    resultPersisted: false,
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
  const currentPresences = (state as any).presence as nkruntime.Presence[];
  const isRejoin = currentPresences.some((p) => p.userId === presence.userId);

  if (!isRejoin && currentPresences.length >= MAX_PLAYERS) {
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
  const started = Boolean((state as any).started);

  presences.forEach((p) => {
    const existingIdx = currentPresences.findIndex(
      (existing) => existing.sessionId === p.sessionId,
    );
    if (existingIdx === -1) {
      currentPresences.push(p);
    } else {
      currentPresences[existingIdx] = p;
    }
    logger.info(`Player joined: ${p.username} (${p.userId})`);
  });

  let gameState = (state as any).gameState as GameState;

  // Initialize game when second player joins the room.
  if (!started && currentPresences.length === MAX_PLAYERS) {
    const players: Player[] = currentPresences.map((p, i) => ({
      userId: p.userId,
      username: p.username,
      symbol: i === 0 ? "X" : "O",
    }));

    gameState = createInitialGameState(players);
    (state as any).gameState = gameState;
    (state as any).started = true;

    dispatcher.broadcastMessage(OpCode.GAME_STATE, JSON.stringify(gameState));
    dispatcher.broadcastMessage(
      OpCode.PLAYER_JOINED,
      JSON.stringify({ players }),
    );

    logger.info("Game fully started with both players");
  }
  else if (gameState) {
    logger.info(
      `Player joined waiting room. Current count: ${currentPresences.length}`,
    );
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
    const activePlayers: Player[] = [];
    for (const userId in gameState.players) {
      activePlayers.push(gameState.players[userId]);
    }
    const winnerUserId = currentPresences.length === 1 ? currentPresences[0].userId : null;
    const stateAny = state as any;
    if (!stateAny.resultPersisted) {
      recordCompletedMatch(
        logger,
        nk,
        ctx.matchId,
        activePlayers,
        winnerUserId,
        false,
      );
      stateAny.resultPersisted = true;
    }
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
  const started = Boolean((state as any).started);

  messages.forEach((msg) => {
    if (msg.opCode === OpCode.MOVE) {
      if (!started) {
        dispatcher.broadcastMessage(
          OpCode.ERROR,
          JSON.stringify({ msg: "Waiting for a second player" }),
          [msg.sender],
        );
        return;
      }

      try {
        const { position } = JSON.parse(msg.data);
        const success = makeMove(gameState, msg.sender.userId, position);

        if (success) {
          dispatcher.broadcastMessage(
            OpCode.GAME_STATE,
            JSON.stringify(gameState),
          );

          if (gameState.gameOver) {
            const stateAny = state as any;
            if (!stateAny.resultPersisted) {
              const activePlayers: Player[] = [];
              for (const userId in gameState.players) {
                activePlayers.push(gameState.players[userId]);
              }

              let winnerUserId: string | null = null;
              if (gameState.winner) {
                for (const userId in gameState.players) {
                  if (gameState.players[userId].symbol === gameState.winner) {
                    winnerUserId = userId;
                    break;
                  }
                }
              }

              recordCompletedMatch(
                logger,
                nk,
                ctx.matchId,
                activePlayers,
                winnerUserId,
                gameState.isDraw,
              );
              stateAny.resultPersisted = true;
            }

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

    if (msg.opCode === OpCode.RESTART) {
      if (!started || !gameState.gameOver) {
        dispatcher.broadcastMessage(
          OpCode.ERROR,
          JSON.stringify({ msg: "Restart is only available after game over" }),
          [msg.sender],
        );
        return;
      }

      const currentPresences: nkruntime.Presence[] = (state as any).presence || [];
      if (currentPresences.length < MAX_PLAYERS) {
        dispatcher.broadcastMessage(
          OpCode.ERROR,
          JSON.stringify({ msg: "Waiting for both players to restart" }),
          [msg.sender],
        );
        return;
      }

      const restartedState = resetGameState(gameState);
      (state as any).gameState = restartedState;
      (state as any).resultPersisted = false;

      dispatcher.broadcastMessage(
        OpCode.GAME_STATE,
        JSON.stringify(restartedState),
      );
      logger.info("Match restarted in same room");
    }

    if (msg.opCode === OpCode.SYNC_STATE) {
      dispatcher.broadcastMessage(
        OpCode.GAME_STATE,
        JSON.stringify(gameState),
        [msg.sender],
      );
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
