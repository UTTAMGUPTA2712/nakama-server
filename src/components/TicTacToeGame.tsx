// src/components/TicTacToeGame.tsx
import React, { useState, useEffect, useCallback } from "react";
import {
  Client,
  Session,
  Match,
  MatchData,
  MatchPresenceEvent,
} from "@heroiclabs/nakama-js";
import {
  GameState,
  MovePayload,
  GameOverPayload,
  ErrorPayload,
  PlayerJoinedPayload,
} from "../types/nakama";

const TicTacToeGame: React.FC<{
  session: Session;
  client: Client;
  username: string;
}> = ({ session, client, username }) => {
  const [matchId, setMatchId] = useState<string | null>(null);
  const [match, setMatch] = useState<Match | null>(null);
  const [gameState, setGameState] = useState<GameState>({
    board: Array(9).fill(null),
    currentPlayer: "X",
    players: [],
    isGameOver: false,
  });
  const [mySymbol, setMySymbol] = useState<"X" | "O" | null>(null);
  const [status, setStatus] = useState<string>("Finding match...");
  const [isMyTurn, setIsMyTurn] = useState(false);

  // Step 1: Find or Create Match (RPC)
  const findOrCreateMatch = useCallback(async () => {
    try {
      const rpcId = "find_or_create_match";
      const result = await client.rpc(session, rpcId, {});

      const newMatchId = result.payload.matchId || result.payload.match_id;
      if (!newMatchId) throw new Error("No matchId returned from RPC");

      setMatchId(newMatchId);
      setStatus("Joining match...");

      // Join the authoritative match
      const joinedMatch = await client.joinMatch(session, newMatchId);
      setMatch(joinedMatch);
      setStatus("Waiting for opponent...");

      console.log("✅ Joined match:", joinedMatch);
    } catch (error) {
      console.error("Error finding/creating match:", error);
      setStatus("Failed to find match. Please try again.");
    }
  }, [client, session]);

  // Handle real-time match data (Main listener)
  const handleMatchData = useCallback(
    (matchData: MatchData) => {
      const opCode = matchData.op_code;

      switch (opCode) {
        case 2: // GAME_STATE
          const newGameState: GameState = JSON.parse(matchData.data);
          setGameState(newGameState);

          const myPlayer = newGameState.players.find(
            (p) => p.userId === session.user_id,
          );
          if (myPlayer) setMySymbol(myPlayer.symbol);

          const isTurn =
            newGameState.currentPlayer === myPlayer?.symbol &&
            !newGameState.isGameOver;
          setIsMyTurn(isTurn);

          if (newGameState.isGameOver) {
            setStatus(
              newGameState.winner
                ? `${newGameState.winner} Wins!`
                : "It's a Draw!",
            );
          }
          break;

        case 3: // GAME_OVER
          const gameOver: GameOverPayload = JSON.parse(matchData.data);
          setGameState((prev) => ({ ...prev, isGameOver: true }));
          setStatus(
            gameOver.winner
              ? `${gameOver.winner} Wins!`
              : gameOver.reason || "Game Over",
          );
          setIsMyTurn(false);
          break;

        case 4: // PLAYER_JOINED
          const joinedData: PlayerJoinedPayload = JSON.parse(matchData.data);
          setGameState((prev) => ({ ...prev, players: joinedData.players }));
          setStatus("Game Started!");
          break;

        case 5: // PLAYER_LEFT
          setStatus("Opponent left the game.");
          setIsMyTurn(false);
          break;

        case 99: // ERROR
          const error: ErrorPayload = JSON.parse(matchData.data);
          setStatus(`Error: ${error.msg}`);
          break;

        default:
          console.warn("Unknown op_code:", opCode);
      }
    },
    [session],
  );

  // Handle presence changes (join/leave)
  const handleMatchPresence = useCallback((presence: MatchPresenceEvent) => {
    if (presence.joins.length > 0) {
      console.log("Player joined:", presence.joins);
    }
    if (presence.leaves.length > 0) {
      console.log("Player left:", presence.leaves);
      setStatus("Opponent disconnected.");
    }
  }, []);

  // Send Move (OpCode 1)
  const makeMove = async (position: number) => {
    if (
      !match ||
      !isMyTurn ||
      gameState.board[position] ||
      gameState.isGameOver
    )
      return;

    const payload: MovePayload = { position };

    try {
      await client.sendMatchState(
        match.id,
        1, // OpCode MOVE
        JSON.stringify(payload),
      );
    } catch (err) {
      console.error("Failed to send move:", err);
    }
  };

  // Setup socket listeners
  useEffect(() => {
    if (!match) return;

    const socket = client.socket;

    socket.onmatchdata = handleMatchData;
    socket.onmatchpresence = handleMatchPresence;

    return () => {
      // Cleanup if needed
    };
  }, [match, handleMatchData, handleMatchPresence, client]);

  // Auto start finding match when component mounts
  useEffect(() => {
    findOrCreateMatch();
  }, [findOrCreateMatch]);

  // Render Board
  const renderCell = (index: number) => {
    const value = gameState.board[index];
    const isWinningCell = false; // You can enhance this later

    return (
      <button
        key={index}
        onClick={() => makeMove(index)}
        disabled={!isMyTurn || !!value || gameState.isGameOver}
        className={`w-24 h-24 text-6xl font-bold border-4 border-gray-700 flex items-center justify-center
          ${value === "X" ? "text-blue-500" : "text-red-500"}
          ${isMyTurn && !value && !gameState.isGameOver ? "hover:bg-gray-800" : ""}
          disabled:cursor-not-allowed transition-all`}>
        {value}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6">
      <div className="text-center mb-8">
        <h1 className="text-5xl font-bold mb-2">Tic Tac Toe</h1>
        <p className="text-xl text-gray-400">Nakama Multiplayer</p>
      </div>

      <div className="bg-gray-900 p-8 rounded-2xl shadow-2xl">
        <div className="flex justify-between items-center mb-6 text-lg">
          <div>
            You:{" "}
            <span className="font-bold text-yellow-400">{mySymbol || "?"}</span>{" "}
            ({username})
          </div>
          <div className="text-center">
            <div className="text-sm text-gray-500">Status</div>
            <div className="font-semibold">{status}</div>
          </div>
          <div>
            Opponent:{" "}
            <span className="font-bold">
              {gameState.players.find((p) => p.userId !== session.user_id)
                ?.symbol || "?"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-8">
          {Array.from({ length: 9 }, (_, i) => renderCell(i))}
        </div>

        {gameState.isGameOver && (
          <button
            onClick={() => window.location.reload()}
            className="w-full py-4 bg-green-600 hover:bg-green-700 rounded-xl font-bold text-xl transition">
            Play Again
          </button>
        )}
      </div>

      <div className="mt-8 text-sm text-gray-500">
        Match ID: {matchId?.slice(0, 8)}...
      </div>
    </div>
  );
};

export default TicTacToeGame;
