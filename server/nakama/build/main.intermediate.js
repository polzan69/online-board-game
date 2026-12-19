"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // src/main.ts
  var require_main = __commonJS({
    "src/main.ts"() {
      var rpcPingBoardGame = function(ctx, logger, nk, payload) {
        logger.info("Ping received from user: %s", ctx.userId || "unknown");
        return JSON.stringify({
          success: true,
          message: "Hello from the authoritative Nakama server!"
        });
      };
      var InitModule = function(ctx, logger, nk, initializer) {
        initializer.registerRpc("ping_board_game", rpcPingBoardGame);
        logger.info("Online Board Game server module initialized!");
        logger.info("Registered RPC: ping_board_game");
      };
      globalThis.InitModule = InitModule;
    }
  });
  require_main();
})();
