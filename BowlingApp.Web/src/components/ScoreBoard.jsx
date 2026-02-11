import React from 'react';

const isFrameComplete = (f) => {
  if (!f) return false;

  // Frames 1-9: strike ends frame, otherwise needs roll2
  if (f.frameNumber < 10) {
    if (f.roll1 == null) return false;
    if (f.roll1 === 10) return true;
    return f.roll2 != null;
  }

  // Frame 10:
  if (f.roll1 == null || f.roll2 == null) return false;

  const strike = f.roll1 === 10;
  const spare = !strike && (f.roll1 + f.roll2 === 10);

  if (strike || spare) return f.roll3 != null;
  return true;
};

const getCurrentFrameIndex = (frames) => {
  if (!frames || frames.length === 0) return 0;

  // Find first incomplete frame (0-based index)
  const idx = frames.findIndex(f => !isFrameComplete(f));
  if (idx >= 0) return idx;

  // All complete
  return 9;
};

const getTotalScore = (frames) => {
  if (!frames || frames.length === 0) return 0;
  // Use the last non-null cumulative score
  for (let i = frames.length - 1; i >= 0; i--) {
    if (frames[i]?.score != null) return frames[i].score;
  }
  return 0;
};

const ScoreBoard = ({ gameData, activePlayerIndex, onFrameClick }) => {
  const players = gameData?.players || [];

  return (
    <div className="mt-8 overflow-x-auto">
      <table className="min-w-full border-collapse border border-gray-300 shadow-sm">
        <thead className="bg-gray-800 text-white">
          <tr>
            <th className="p-3 text-left w-48">Player</th>
            {Array.from({ length: 10 }).map((_, i) => (
              <th key={i} className="p-3 border-l border-gray-600 w-16 text-center">{i + 1}</th>
            ))}
            <th className="p-3 border-l border-gray-600 w-20 text-center">Total</th>
          </tr>
        </thead>

        <tbody className="bg-white">
          {players.length > 0 ? (
            players.map((player, index) => {
              const isActivePlayer = index === activePlayerIndex;
              const frames = player.frames || [];
              const currentFrameIndex = getCurrentFrameIndex(frames);

              return (
                <tr
                  key={player.id}
                  className={`border-b border-gray-200 transition-colors duration-200
                    ${isActivePlayer ? 'bg-blue-50 ring-2 ring-blue-500 ring-inset' : 'hover:bg-gray-50'}
                  `}
                >
                  <td className="p-3 font-semibold text-gray-800 border-r border-gray-200 flex items-center gap-2">
                    {player.name}
                    {isActivePlayer && <span className="text-blue-600 animate-pulse text-xs">● Active</span>}
                  </td>

                  {Array.from({ length: 10 }).map((_, i) => {
                    const frame = frames[i] || { frameNumber: i + 1, roll1: null, roll2: null, roll3: null, score: null };
                    const isCurrentFrame = isActivePlayer && i === currentFrameIndex;
                    const isClickable = isActivePlayer;

                    const r1 = frame.roll1;
                    const r2 = frame.roll2;

                    return (
                      <td
                        key={i}
                        className={`p-0 border-r border-gray-200 align-top
                          ${isClickable ? 'cursor-pointer hover:bg-blue-100' : ''}
                          ${isCurrentFrame ? 'bg-yellow-50 ring-2 ring-yellow-400 ring-inset z-10' : ''}
                        `}
                        onClick={() => isClickable && onFrameClick && onFrameClick(index, i + 1)}
                      >
                        <div className="flex flex-col h-full">
                          <div className="flex h-8 border-b border-gray-100">
                            <span className="w-1/2 flex items-center justify-center border-r border-gray-100 text-sm h-full">
                              {r1 === 10 ? 'X' : (r1 ?? '')}
                            </span>

                            <span className="w-1/2 flex items-center justify-center text-sm bg-gray-50 h-full">
                              {r2 === 10 ? 'X' :
                                (r1 != null && r2 != null && r1 + r2 === 10) ? '/' : (r2 ?? '')
                              }
                              {i === 9 && frame.roll3 != null && <span className="ml-1 text-xs">({frame.roll3})</span>}
                            </span>
                          </div>

                          <div className="h-8 flex items-center justify-center font-bold text-gray-900">
                            {frame.score ?? ''}
                          </div>
                        </div>
                      </td>
                    );
                  })}

                  <td className="p-3 text-center font-bold text-xl text-blue-600">
                    {getTotalScore(frames)}
                  </td>
                </tr>
              );
            })
          ) : (
            <tr>
              <td colSpan="12" className="p-4 text-center text-gray-400 italic">
                No players added yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default ScoreBoard;