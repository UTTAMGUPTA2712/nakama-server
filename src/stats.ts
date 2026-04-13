function defaultSummary(): PlayerSummary {
  return {
    wins: 0,
    losses: 0,
    draws: 0,
    lastWinAt: null,
  };
}

function parseRpcPayload(payload: string): any {
  if (!payload) {
    return {};
  }

  try {
    return JSON.parse(payload);
  } catch (_e) {
    return {};
  }
}

function getPlayerSummary(
  nk: nkruntime.Nakama,
  userId: string,
): PlayerSummary {
  const objects = nk.storageRead([
    {
      collection: STATS_COLLECTION,
      key: SUMMARY_KEY,
      userId: userId,
    },
  ]);

  if (objects.length === 0) {
    return defaultSummary();
  }

  const value = objects[0].value as any;
  return {
    wins: Number(value.wins || 0),
    losses: Number(value.losses || 0),
    draws: Number(value.draws || 0),
    lastWinAt: value.lastWinAt ? Number(value.lastWinAt) : null,
  };
}

function writePlayerSummary(
  nk: nkruntime.Nakama,
  userId: string,
  summary: PlayerSummary,
) {
  nk.storageWrite([
    {
      collection: STATS_COLLECTION,
      key: SUMMARY_KEY,
      userId: userId,
      value: summary,
      permissionRead: 1,
      permissionWrite: 0,
    },
  ]);
}

function writeMatchHistory(
  nk: nkruntime.Nakama,
  userId: string,
  entry: MatchHistoryRecord,
) {
  nk.storageWrite([
    {
      collection: HISTORY_COLLECTION,
      key: entry.matchId + "_" + entry.playedAt,
      userId: userId,
      value: entry,
      permissionRead: 1,
      permissionWrite: 0,
    },
  ]);
}

function syncLeaderboardRecord(
  nk: nkruntime.Nakama,
  userId: string,
  username: string,
  summary: PlayerSummary,
) {
  const subscore = -summary.losses;
  const metadata = {
    username: username || "",
    draws: summary.draws,
    lastWinAt: summary.lastWinAt,
  };

  nk.leaderboardRecordWrite(
    LEADERBOARD_ID,
    userId,
    username || "",
    summary.wins,
    subscore,
    metadata,
  );
}

function updatePlayerStats(
  nk: nkruntime.Nakama,
  userId: string,
  username: string,
  result: "win" | "loss" | "draw",
  playedAt: number,
) {
  const summary = getPlayerSummary(nk, userId);

  if (result === "win") {
    summary.wins += 1;
    summary.lastWinAt = playedAt;
  } else if (result === "loss") {
    summary.losses += 1;
  } else {
    summary.draws += 1;
  }

  writePlayerSummary(nk, userId, summary);
  syncLeaderboardRecord(nk, userId, username, summary);
}

function recordCompletedMatch(
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  matchId: string,
  players: Player[],
  winnerUserId: string | null,
  isDraw: boolean,
) {
  if (players.length !== 2) {
    return;
  }

  const playedAt = Date.now();
  const playerA = players[0];
  const playerB = players[1];

  let resultA: "win" | "loss" | "draw" = "draw";
  let resultB: "win" | "loss" | "draw" = "draw";

  if (!isDraw && winnerUserId) {
    resultA = playerA.userId === winnerUserId ? "win" : "loss";
    resultB = playerB.userId === winnerUserId ? "win" : "loss";
  }

  const entryA: MatchHistoryRecord = {
    matchId: matchId,
    playedAt: playedAt,
    result: resultA,
    opponentId: playerB.userId,
    opponentUsername: playerB.username,
  };
  const entryB: MatchHistoryRecord = {
    matchId: matchId,
    playedAt: playedAt,
    result: resultB,
    opponentId: playerA.userId,
    opponentUsername: playerA.username,
  };

  writeMatchHistory(nk, playerA.userId, entryA);
  writeMatchHistory(nk, playerB.userId, entryB);

  updatePlayerStats(nk, playerA.userId, playerA.username, resultA, playedAt);
  updatePlayerStats(nk, playerB.userId, playerB.username, resultB, playedAt);

  logger.info("Match result stored for both players");
}

const rpcGetMatchHistory: nkruntime.RpcFunction = function (
  ctx,
  logger,
  nk,
  payload,
) {
  const body = parseRpcPayload(payload);
  let limit = Number(body.limit || 20);
  if (!limit || limit < 1) {
    limit = 20;
  }
  if (limit > 100) {
    limit = 100;
  }

  const cursor = body.cursor ? String(body.cursor) : "";
  const records = nk.storageList(ctx.userId, HISTORY_COLLECTION, limit, cursor);
  return JSON.stringify({
    records: records.objects,
    cursor: records.cursor || "",
  });
};

const rpcGetLeaderboard: nkruntime.RpcFunction = function (
  ctx,
  logger,
  nk,
  payload,
) {
  const body = parseRpcPayload(payload);
  let limit = Number(body.limit || 20);
  if (!limit || limit < 1) {
    limit = 20;
  }
  if (limit > 100) {
    limit = 100;
  }

  const cursor = body.cursor ? String(body.cursor) : "";
  const listed = nk.leaderboardRecordsList(LEADERBOARD_ID, [], limit, cursor);
  const records = listed.records || [];

  records.sort(function (a, b) {
    if (a.score !== b.score) {
      return b.score - a.score;
    }
    if (a.subscore !== b.subscore) {
      return b.subscore - a.subscore;
    }

    const aMeta = (a.metadata || {}) as any;
    const bMeta = (b.metadata || {}) as any;
    const aLastWin = Number(aMeta.lastWinAt || 0);
    const bLastWin = Number(bMeta.lastWinAt || 0);
    return bLastWin - aLastWin;
  });

  return JSON.stringify({
    records: records,
    cursor: listed.nextCursor || "",
  });
};
