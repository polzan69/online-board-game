
function rpcCreateRoom(
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  payload: string
): string {
  if (!ctx.userId) {
    throw new Error("Authentication required.");
  }

  const matchId = nk.matchCreate("board_game_match", {
    creatorId: ctx.userId
  });

  logger.info(
    "Room created by %s with match ID %s",
    ctx.userId,
    matchId
  );

  return JSON.stringify({
    success: true,
    matchId: matchId
  });
}

