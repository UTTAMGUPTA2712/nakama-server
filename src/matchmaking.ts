const rpcFindOrCreateMatch: nkruntime.RpcFunction = function (
  ctx,
  logger,
  nk,
  payload,
) {
  const matches = nk.matchList(10, true, null, null, 2, "tictactoe");

  if (matches.length > 0) {
    return JSON.stringify({ matchId: matches[0].matchId });
  }

  const matchId = nk.matchCreate("tictactoe_match", { invited: [] });
  return JSON.stringify({ matchId });
};
