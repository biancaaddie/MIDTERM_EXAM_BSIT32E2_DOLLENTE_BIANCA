import { useState } from 'react'
import PlayerSetup from './components/PlayerSetup'
import ScoreBoard from './components/ScoreBoard'
import RollModal from './components/RollModal'
import GameOverModal from './components/GameOverModal'
import { createGame, getGame, rollBall } from './api/gameService'

const isLive = import.meta.env.VITE_APP_MODE === 'LIVE';

function App() {
  const [game, setGame] = useState(null);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  // Modal States
  const [isRollModalOpen, setIsRollModalOpen] = useState(false);
  const [selectedFrame, setSelectedFrame] = useState(null); // { playerIndex, frameNumber }
  const [isGameOver, setIsGameOver] = useState(false);

  // Helper: keep frontend index synced with backend currentPlayerId
  const syncActivePlayerIndexFromGame = (g) => {
    if (!g?.players?.length) return;
    if (g.currentPlayerId == null) return;

    const idx = g.players.findIndex(p => p.id === g.currentPlayerId);
    if (idx >= 0) setCurrentPlayerIndex(idx);
  };

  const handleStartGame = async (players) => {
    setLoading(true);
    setIsGameOver(false);

    try {
      if (isLive) {
        console.log("Starting game in LIVE mode...");
        const newGame = await createGame(players);
        setGame(newGame);
        syncActivePlayerIndexFromGame(newGame);
      } else {
        console.log("Starting game in MOCK mode...");
        await new Promise(resolve => setTimeout(resolve, 500));

        setGame({
          id: 999,
          players: players.map((p, i) => ({ id: i, name: p, frames: [] }))
        });
      }
    } catch (error) {
      console.error("Failed to start game", error);
      alert("Error starting game. Check console.");
    } finally {
      setLoading(false);
    }
  };

  // ✅ LIVE helpers: find the current player + current frame from backend response
  const getLivePlayerAndFrame = (g) => {
    if (!g?.players?.length || g.currentPlayerId == null || g.currentFrameNumber == null) return null;

    const p = g.players.find(x => x.id === g.currentPlayerId);
    if (!p) return null;

    const f = (p.frames || []).find(fr => fr.frameNumber === g.currentFrameNumber) || null;
    return { player: p, frame: f };
  };

  const handleRoll = async (pins) => {
    if (!game) return;

    try {
      if (isLive) {
        // ✅ LIVE MODE: ALWAYS use backend currentPlayerId
        const livePlayerId = game.currentPlayerId;
        const livePlayer = game.players.find(p => p.id === livePlayerId);

        if (!livePlayer) {
          console.error("Could not find current player from backend:", livePlayerId);
          alert("Current player not found. Check console.");
          return;
        }

        await rollBall(game.id, livePlayer.id, pins);

        const updatedGame = await getGame(game.id);
        setGame(updatedGame);
        syncActivePlayerIndexFromGame(updatedGame);

        if (updatedGame.isFinished) setIsGameOver(true);
      } else {
        // ===============================
        // MOCK MODE (unchanged)
        // ===============================
        const playerIndex = selectedFrame ? selectedFrame.playerIndex : currentPlayerIndex;
        const currentPlayer = game.players[playerIndex];

        console.log(`[MOCK] Player ${currentPlayer.name} rolled ${pins} pins.`);

        const newPlayers = [...game.players];
        const player = newPlayers[playerIndex];

        const currentFrame = player.frames[player.frames.length - 1];
        const isRoll2 = currentFrame && currentFrame.roll2 === null && currentFrame.roll1 !== 10;

        if (isRoll2) {
          const remaining = 10 - currentFrame.roll1;
          if (pins > remaining) {
            alert(`Invalid Roll! Only ${remaining} pins left.`);
            return;
          }

          currentFrame.roll2 = pins;
          const prevScore = player.frames.length > 1 ? player.frames[player.frames.length - 2].score : 0;
          currentFrame.score = prevScore + currentFrame.roll1 + pins;

          setCurrentPlayerIndex((prev) => (prev + 1) % game.players.length);
        } else {
          const prevScore = player.frames.length > 0 ? player.frames[player.frames.length - 1].score || 0 : 0;
          const isStrike = pins === 10;

          player.frames.push({
            roll1: pins,
            roll2: null,
            score: isStrike ? prevScore + 10 : null
          });

          if (isStrike) {
            setCurrentPlayerIndex((prev) => (prev + 1) % game.players.length);
          }
        }

        setGame({ ...game, players: newPlayers });

        const allFinished = newPlayers.every(p =>
          p.frames.length >= 10 && (p.frames[9].roll2 !== null || p.frames[9].roll1 === 10)
        );
        if (allFinished) setIsGameOver(true);
      }

      // Close modal
      setIsRollModalOpen(false);
      setSelectedFrame(null);
    } catch (error) {
      console.error("Error submitting roll", error);
      alert(error?.message || "Error submitting roll. Check console.");
    }
  };

  const activePlayer = game?.players?.[currentPlayerIndex];

  const onFrameClick = (playerIndex, frameNumber) => {
    // ✅ LIVE MODE: only active player's row is clickable (ScoreBoard enforces)
    setSelectedFrame({ playerIndex, frameNumber });
    setIsRollModalOpen(true);
  };

  // ✅ LIVE MODE: compute max pins based on current frame state (not always 10)
  const getMaxPinsForModal = () => {
    if (!game) return 10;

    if (isLive) {
      const info = getLivePlayerAndFrame(game);
      const f = info?.frame;
      if (!f) return 10;

      // roll1 not set yet
      if (f.roll1 == null) return 10;

      // frames 1-9
      if (f.frameNumber < 10) {
        if (f.roll1 === 10) return 10;      // strike (backend will advance)
        if (f.roll2 == null) return 10 - f.roll1; // roll2 max remaining pins
        return 10;
      }

      // 10th frame (backend validates; allow 0..10)
      return 10;
    }

    // MOCK mode (unchanged)
    if (!selectedFrame || !game) return 10;
    const player = game.players[selectedFrame.playerIndex];
    const currentFrame = player.frames[player.frames.length - 1];

    if (currentFrame && currentFrame.roll2 === null && currentFrame.roll1 !== 10) {
      return 10 - currentFrame.roll1;
    }
    return 10;
  };

  // ✅ LIVE MODE: compute roll number based on frame state (not always 1)
  const getRollNumberForModal = () => {
    if (!game) return 1;

    if (isLive) {
      const info = getLivePlayerAndFrame(game);
      const f = info?.frame;
      if (!f) return 1;

      if (f.roll1 == null) return 1;
      if (f.roll2 == null) return 2;

      // only possible in 10th frame
      return 3;
    }

    // MOCK mode (unchanged)
    if (!selectedFrame || !game) return 1;
    const player = game.players[selectedFrame.playerIndex];
    const currentFrame = player.frames[player.frames.length - 1];

    if (currentFrame && currentFrame.roll2 === null && currentFrame.roll1 !== 10) {
      return 2;
    }
    return 1;
  };

  return (
    <div className="min-h-screen bg-gray-100 pb-10">
      {!isLive ? (
        <div className="bg-red-600 text-white text-center py-2 font-bold shadow-md">
          ⚠️ MOCK MODE: Not Connected to API (Check .env.local)
        </div>
      ) : (
        <div className="bg-green-600 text-white text-center py-2 font-bold shadow-md">
          ✅ LIVE MODE: Connected to API
        </div>
      )}

      <div className="px-4 py-10">
        <header className="text-center mb-10">
          <h1 className="text-4xl font-extrabold text-blue-900 tracking-tight">Bowling Score Keeper 🎳</h1>
          <p className="text-gray-600 mt-2">Midterm Exam Application</p>
        </header>

        <main className="max-w-6xl mx-auto">
          {!game ? (
            <PlayerSetup onStartGame={handleStartGame} />
          ) : (
            <div className="space-y-8">
              <div className="bg-white p-6 rounded-xl shadow-lg relative">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-2xl font-bold text-gray-800">Game #{game.id}</h2>
                  <div className="flex gap-3">
                    <span className="bg-blue-100 text-blue-800 px-4 py-2 rounded-full text-sm font-bold flex items-center">
                      Current Turn: {activePlayer?.name}
                    </span>
                  </div>
                </div>

                <ScoreBoard
                  gameData={game}
                  activePlayerIndex={currentPlayerIndex}
                  onFrameClick={onFrameClick}
                />
              </div>
            </div>
          )}
        </main>

        {game && (
          <RollModal
            isOpen={isRollModalOpen}
            onClose={() => setIsRollModalOpen(false)}
            onRoll={handleRoll}
            playerName={selectedFrame ? game.players[selectedFrame.playerIndex].name : ''}
            frameNumber={selectedFrame?.frameNumber}
            rollNumber={getRollNumberForModal()}
            maxPins={getMaxPinsForModal()}
          />
        )}

       <GameOverModal
  isOpen={isGameOver}
  players={game?.players || []}
  onRestart={() => {
    setGame(null);
    setIsGameOver(false);
    setSelectedFrame(null);
    setIsRollModalOpen(false);
    setCurrentPlayerIndex(0);
  }}
/>
      </div>
    </div>
  )
}

export default App