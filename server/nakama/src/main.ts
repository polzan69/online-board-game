
function rpcPingBoardGame(
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  payload: string
): string {
  logger.info(
    "Ping received from user: %s",
    ctx.userId || "unknown"
  );

  return JSON.stringify({
    success: true,
    message: "Hello from the authoritative Nakama server!"
  });
}

function InitModule(
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  initializer: nkruntime.Initializer
): void {
  // Register our test RPC.
  initializer.registerRpc(
    "ping_board_game",
    rpcPingBoardGame
  );
  initializer.registerRpc("create_room", rpcCreateRoom);

  // Register our authoritative match handler.
  initializer.registerMatch(
    "board_game_match",
    boardGameMatchHandler
  );

  logger.info("Online Board Game server module initialized!");
  logger.info("Registered RPC: ping_board_game");
  logger.info("Registered match handler: board_game_match");
  logger.info("Registered RPC: create_room");
}

