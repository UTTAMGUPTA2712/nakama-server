
let InitModule: nkruntime.InitModule = function (ctx, logger, nk, initializer) {
  logger.info("=== TicTacToe Nakama Module Loading ===");

  try {
    initializer.registerRpc("find_or_create_match", rpcFindOrCreateMatch);
    initializer.registerRpc("create_room", rpcCreateRoom);
    initializer.registerRpc("list_rooms", rpcListRooms);
    initializer.registerRpc("join_room", rpcJoinRoom);
    initializer.registerRpc("get_match_history", rpcGetMatchHistory);
    initializer.registerRpc("get_leaderboard", rpcGetLeaderboard);
    logger.info("RPC 'find_or_create_match' registered");
  } catch (e) {
    logger.error("Failed to register RPC: " + e);
  }

  try {
    nk.leaderboardCreate(
      LEADERBOARD_ID,
      true,
      nkruntime.SortOrder.DESCENDING,
      nkruntime.Operator.BEST,
      null,
      { game: "tictactoe" },
    );
    logger.info("Leaderboard initialized: " + LEADERBOARD_ID);
  } catch (e) {
    logger.info("Leaderboard already exists or could not be created: " + e);
  }

  try {
    initializer.registerMatch("tictactoe_match", {
      matchInit: matchInit,
      matchJoinAttempt: matchJoinAttempt,
      matchJoin: matchJoin,
      matchLeave: matchLeave,
      matchLoop: matchLoop,
      matchTerminate: matchTerminate,
      // matchSignal: matchSignal,
    });
    logger.info("Match handler 'tictactoe_match' registered successfully");
  } catch (e) {
    logger.error("Failed to register match handler: " + e);
  }

  logger.info("=== TicTacToe Module Loaded Successfully ===");
};

InitModule;
