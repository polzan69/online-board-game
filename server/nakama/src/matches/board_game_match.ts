
interface BoardGameMatchState {
  players: { [userId: string]: nkruntime.Presence };
  hostId: string | null;
  phase: string;
  maxPlayers: number;
  
  emptySinceTick: number | null;
}

// Operation codes
const OP_CODE_LOBBY_STATE = 1;

// Broadcast the current lobby state to all connected players.
function broadcastLobbyState(
  dispatcher: nkruntime.MatchDispatcher,
  state: BoardGameMatchState
): void {
  const players = Object.keys(state.players).map(function (userId) {
    const presence = state.players[userId];

    return {
      userId: presence.userId,
      username: presence.username,
      isHost: presence.userId === state.hostId
    };
  });

  const lobbyState = {
    phase: state.phase,
    hostId: state.hostId,
    playerCount: players.length,
    maxPlayers: state.maxPlayers,
    players: players
  };

  dispatcher.broadcastMessage(
    OP_CODE_LOBBY_STATE,
    JSON.stringify(lobbyState)
  );
}

// Initialize the authoritative match.
const boardGameMatchInit: nkruntime.MatchInitFunction = function (
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  params: { [key: string]: any }
): { state: BoardGameMatchState; tickRate: number; label: string } {

  const creatorId =
    typeof params.creatorId === "string"
      ? params.creatorId
      : "";

  if (!creatorId) {
    throw new Error("Match creator ID is required.");
  }

  const state: BoardGameMatchState = {
    players: {},
    hostId: creatorId,
    phase: "waiting",
    maxPlayers: 6,
    emptySinceTick: null,
  };

  logger.info("Room host assigned: %s", creatorId);
  logger.info("Board game match initialized.");

  return {
    state: state,
    tickRate: 1,
    label: JSON.stringify({
      phase: state.phase,
      playerCount: 0,
      maxPlayers: state.maxPlayers
    })
  };
};

// Validate players attempting to join the match.
const boardGameMatchJoinAttempt: nkruntime.MatchJoinAttemptFunction =
  function (
    ctx,
    logger,
    nk,
    dispatcher,
    tick,
    state,
    presence,
    metadata
  ) {
    const currentState = state as BoardGameMatchState;

    if (Object.keys(currentState.players).length >= currentState.maxPlayers) {
      return {
        state: currentState,
        accept: false,
        rejectMessage: "Room is full."
      };
    }

    return {
      state: currentState,
      accept: true
    };
  };

// Register players joining the match.
const boardGameMatchJoin: nkruntime.MatchJoinFunction =
  function (
    ctx,
    logger,
    nk,
    dispatcher,
    tick,
    state,
    presences
  ) {
    const currentState = state as BoardGameMatchState;

    for (const presence of presences) {
      currentState.players[presence.userId] = presence;

      logger.info(
        "Player joined board game match: %s",
        presence.userId
      );
    }
    
    
    // Assign a host if the room currently has none.
    if (currentState.hostId === null) {
      const playerIds = Object.keys(currentState.players);

      if (playerIds.length > 0) {
        currentState.hostId = playerIds[0];

        logger.info(
          "Host assigned after player joined: %s",
          currentState.hostId
        );
      }
    }


    const playerCount = Object.keys(currentState.players).length;

    if (playerCount > 0 && currentState.emptySinceTick !== null) {
      currentState.emptySinceTick = null;

      logger.info(
        "Empty-room cleanup countdown cancelled. Player joined."
      );
    }

    // Update the public match label.
    dispatcher.matchLabelUpdate(JSON.stringify({
      phase: currentState.phase,
      playerCount: playerCount,
      maxPlayers: currentState.maxPlayers
    }));

    logger.info("Lobby player count updated: %d", playerCount);

    // Broadcast the updated lobby state to all players.
    broadcastLobbyState(dispatcher, currentState);

    logger.info("Lobby state broadcast after player join.");

    return {
      state: currentState
    };
  };

// Remove players leaving the match.
const boardGameMatchLeave: nkruntime.MatchLeaveFunction =
  function (
    ctx,
    logger,
    nk,
    dispatcher,
    tick,
    state,
    presences
  ) {
    const currentState = state as BoardGameMatchState;

    for (const presence of presences) {
      delete currentState.players[presence.userId];

      logger.info(
        "Player left board game match: %s",
        presence.userId
      );
    }
    
    
    // Reassign the host if the previous host has left.
    if (
      currentState.hostId !== null &&
      !currentState.players[currentState.hostId]
    ) {
      const remainingPlayerIds = Object.keys(currentState.players);

      if (remainingPlayerIds.length > 0) {
        currentState.hostId = remainingPlayerIds[0];

        logger.info(
          "Room host reassigned to: %s",
          currentState.hostId
        );
      } else {
        currentState.hostId = null;

        logger.info("Room is empty. Host assignment cleared.");
      }
    }

    const playerCount = Object.keys(currentState.players).length;
    
    if (playerCount === 0) {
      currentState.emptySinceTick = tick;

      logger.info(
        "Room is empty. Cleanup countdown started at tick: %d",
        tick
      );
    }

    // Update the public match label.
    dispatcher.matchLabelUpdate(JSON.stringify({
      phase: currentState.phase,
      playerCount: playerCount,
      maxPlayers: currentState.maxPlayers
    }));

    logger.info("Lobby player count updated: %d", playerCount);

    // Broadcast the updated lobby state to remaining players.
    broadcastLobbyState(dispatcher, currentState);

    logger.info("Lobby state broadcast after player leave.");

    return {
      state: currentState
    };
  };


const boardGameMatchLoop: nkruntime.MatchLoopFunction =
  function (
    ctx,
    logger,
    nk,
    dispatcher,
    tick,
    state,
    messages
  ) {
    const currentState = state as BoardGameMatchState;

    // Check whether the room has been empty for 30 seconds.
    if (currentState.emptySinceTick !== null) {
      const elapsedTicks = tick - currentState.emptySinceTick;

      if (
        Object.keys(currentState.players).length === 0 &&
        elapsedTicks >= 30
      ) {
        logger.info(
          "Empty room expired after 30 seconds. Terminating match."
        );

        // Returning null tells Nakama to terminate the match.
        return null;
      }
    }

    return {
      state: currentState
    };
  };




// Handle match termination.
const boardGameMatchTerminate: nkruntime.MatchTerminateFunction =
  function (
    ctx,
    logger,
    nk,
    dispatcher,
    tick,
    state,
    graceSeconds
  ) {
    logger.info("Board game match terminating.");

    return {
      state: state
    };
  };

// Handle match signals.
const boardGameMatchSignal: nkruntime.MatchSignalFunction =
  function (
    ctx,
    logger,
    nk,
    dispatcher,
    tick,
    state,
    data
  ) {
    return {
      state: state,
      data: "OK"
    };
  };

// Register all authoritative match callbacks.
const boardGameMatchHandler: nkruntime.MatchHandler = {
  matchInit: boardGameMatchInit,
  matchJoinAttempt: boardGameMatchJoinAttempt,
  matchJoin: boardGameMatchJoin,
  matchLeave: boardGameMatchLeave,
  matchLoop: boardGameMatchLoop,
  matchTerminate: boardGameMatchTerminate,
  matchSignal: boardGameMatchSignal
};

