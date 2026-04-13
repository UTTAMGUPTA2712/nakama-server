
let InitModule: nkruntime.InitModule = function (ctx, logger, nk, initializer) {
  logger.info("=== TicTacToe Nakama Module Loading ===");

  try {
    initializer.registerRpc("find_or_create_match", rpcFindOrCreateMatch);
    initializer.registerRpc("create_room", rpcCreateRoom);
    initializer.registerRpc("list_rooms", rpcListRooms);
    initializer.registerRpc("join_room", rpcJoinRoom);
    logger.info("RPC 'find_or_create_match' registered");
  } catch (e) {
    logger.error("Failed to register RPC: " + e);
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
