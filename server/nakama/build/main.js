"use strict";
// Operation codes
var OP_CODE_LOBBY_STATE = 1;
// Broadcast the current lobby state to all connected players.
function broadcastLobbyState(dispatcher, state) {
    var players = Object.keys(state.players).map(function (userId) {
        var presence = state.players[userId];
        return {
            userId: presence.userId,
            username: presence.username,
            isHost: presence.userId === state.hostId
        };
    });
    var lobbyState = {
        phase: state.phase,
        hostId: state.hostId,
        playerCount: players.length,
        maxPlayers: state.maxPlayers,
        players: players
    };
    dispatcher.broadcastMessage(OP_CODE_LOBBY_STATE, JSON.stringify(lobbyState));
}
// Initialize the authoritative match.
var boardGameMatchInit = function (ctx, logger, nk, params) {
    var creatorId = typeof params.creatorId === "string"
        ? params.creatorId
        : "";
    if (!creatorId) {
        throw new Error("Match creator ID is required.");
    }
    var state = {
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
var boardGameMatchJoinAttempt = function (ctx, logger, nk, dispatcher, tick, state, presence, metadata) {
    var currentState = state;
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
var boardGameMatchJoin = function (ctx, logger, nk, dispatcher, tick, state, presences) {
    var currentState = state;
    for (var _i = 0, presences_1 = presences; _i < presences_1.length; _i++) {
        var presence = presences_1[_i];
        currentState.players[presence.userId] = presence;
        logger.info("Player joined board game match: %s", presence.userId);
    }
    // Assign a host if the room currently has none.
    if (currentState.hostId === null) {
        var playerIds = Object.keys(currentState.players);
        if (playerIds.length > 0) {
            currentState.hostId = playerIds[0];
            logger.info("Host assigned after player joined: %s", currentState.hostId);
        }
    }
    var playerCount = Object.keys(currentState.players).length;
    if (playerCount > 0 && currentState.emptySinceTick !== null) {
        currentState.emptySinceTick = null;
        logger.info("Empty-room cleanup countdown cancelled. Player joined.");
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
var boardGameMatchLeave = function (ctx, logger, nk, dispatcher, tick, state, presences) {
    var currentState = state;
    for (var _i = 0, presences_2 = presences; _i < presences_2.length; _i++) {
        var presence = presences_2[_i];
        delete currentState.players[presence.userId];
        logger.info("Player left board game match: %s", presence.userId);
    }
    // Reassign the host if the previous host has left.
    if (currentState.hostId !== null &&
        !currentState.players[currentState.hostId]) {
        var remainingPlayerIds = Object.keys(currentState.players);
        if (remainingPlayerIds.length > 0) {
            currentState.hostId = remainingPlayerIds[0];
            logger.info("Room host reassigned to: %s", currentState.hostId);
        }
        else {
            currentState.hostId = null;
            logger.info("Room is empty. Host assignment cleared.");
        }
    }
    var playerCount = Object.keys(currentState.players).length;
    if (playerCount === 0) {
        currentState.emptySinceTick = tick;
        logger.info("Room is empty. Cleanup countdown started at tick: %d", tick);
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
var boardGameMatchLoop = function (ctx, logger, nk, dispatcher, tick, state, messages) {
    var currentState = state;
    // Check whether the room has been empty for 30 seconds.
    if (currentState.emptySinceTick !== null) {
        var elapsedTicks = tick - currentState.emptySinceTick;
        if (Object.keys(currentState.players).length === 0 &&
            elapsedTicks >= 30) {
            logger.info("Empty room expired after 30 seconds. Terminating match.");
            // Returning null tells Nakama to terminate the match.
            return null;
        }
    }
    return {
        state: currentState
    };
};
// Handle match termination.
var boardGameMatchTerminate = function (ctx, logger, nk, dispatcher, tick, state, graceSeconds) {
    logger.info("Board game match terminating.");
    return {
        state: state
    };
};
// Handle match signals.
var boardGameMatchSignal = function (ctx, logger, nk, dispatcher, tick, state, data) {
    return {
        state: state,
        data: "OK"
    };
};
// Register all authoritative match callbacks.
var boardGameMatchHandler = {
    matchInit: boardGameMatchInit,
    matchJoinAttempt: boardGameMatchJoinAttempt,
    matchJoin: boardGameMatchJoin,
    matchLeave: boardGameMatchLeave,
    matchLoop: boardGameMatchLoop,
    matchTerminate: boardGameMatchTerminate,
    matchSignal: boardGameMatchSignal
};
function rpcCreateRoom(ctx, logger, nk, payload) {
    if (!ctx.userId) {
        throw new Error("Authentication required.");
    }
    var matchId = nk.matchCreate("board_game_match", {
        creatorId: ctx.userId
    });
    logger.info("Room created by %s with match ID %s", ctx.userId, matchId);
    return JSON.stringify({
        success: true,
        matchId: matchId
    });
}
function rpcPingBoardGame(ctx, logger, nk, payload) {
    logger.info("Ping received from user: %s", ctx.userId || "unknown");
    return JSON.stringify({
        success: true,
        message: "Hello from the authoritative Nakama server!"
    });
}
function InitModule(ctx, logger, nk, initializer) {
    // Register our test RPC.
    initializer.registerRpc("ping_board_game", rpcPingBoardGame);
    initializer.registerRpc("create_room", rpcCreateRoom);
    // Register our authoritative match handler.
    initializer.registerMatch("board_game_match", boardGameMatchHandler);
    logger.info("Online Board Game server module initialized!");
    logger.info("Registered RPC: ping_board_game");
    logger.info("Registered match handler: board_game_match");
    logger.info("Registered RPC: create_room");
}
