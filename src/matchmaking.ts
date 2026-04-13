function listOpenMatches(nk: nkruntime.Nakama): nkruntime.Match[] {
  const matches = nk.matchList(50, true, MATCH_LABEL, 0, MAX_PLAYERS, null);
  const openMatches: nkruntime.Match[] = [];

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    if (match.size < MAX_PLAYERS) {
      openMatches.push(match);
    }
  }

  return openMatches;
}

function parsePayload(payload: string): Record<string, string> {
  if (!payload) {
    return {};
  }

  try {
    return JSON.parse(payload);
  } catch (_err) {
    return {};
  }
}

const rpcFindOrCreateMatch: nkruntime.RpcFunction = function (
  ctx,
  logger,
  nk,
  payload,
) {
  const openMatches = listOpenMatches(nk);
  if (openMatches.length > 0) {
    return JSON.stringify({ matchId: openMatches[0].matchId });
  }

  const matchId = nk.matchCreate("tictactoe_match", { createdBy: ctx.userId });
  return JSON.stringify({ matchId });
};

const rpcCreateRoom: nkruntime.RpcFunction = function (
  ctx,
  logger,
  nk,
  payload,
) {
  const body = parsePayload(payload);
  const roomName = (body.roomName || "").trim();
  const matchId = nk.matchCreate("tictactoe_match", {
    createdBy: ctx.userId,
    roomName: roomName || "Tic-Tac-Toe Room",
  });

  return JSON.stringify({ matchId });
};

const rpcListRooms: nkruntime.RpcFunction = function (ctx, logger, nk, payload) {
  const openMatches = listOpenMatches(nk);
  const rooms = openMatches.map((match) => ({
    matchId: match.matchId,
    playerCount: match.size,
    maxPlayers: MAX_PLAYERS,
    label: MATCH_LABEL,
  }));

  return JSON.stringify({ rooms });
};

const rpcJoinRoom: nkruntime.RpcFunction = function (ctx, logger, nk, payload) {
  const body = parsePayload(payload);
  const matchId = (body.matchId || "").trim();

  if (!matchId) {
    throw new Error("matchId is required");
  }

  const matches = nk.matchList(100, true, null, 0, MAX_PLAYERS, null);
  let selectedMatch: nkruntime.Match | null = null;
  for (let i = 0; i < matches.length; i++) {
    if (matches[i].matchId === matchId) {
      selectedMatch = matches[i];
      break;
    }
  }

  if (!selectedMatch) {
    throw new Error("Room not found");
  }

  if (selectedMatch.size >= MAX_PLAYERS) {
    throw new Error("Room is full");
  }

  return JSON.stringify({ matchId });
};
