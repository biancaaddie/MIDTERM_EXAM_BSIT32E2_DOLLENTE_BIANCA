import React from 'react';

const ScoreBoard = ({ gameData, activePlayerIndex, onFrameClick }) => {
  const players = gameData?.players || [];

  // ✅ LIVE-friendly: backend always returns 10 frames, so we must detect "current frame" by completeness
  const isFrameComplete = (f) => {
    const r1 = f?.roll1;
    const r2 = f?.roll2;
    const r3 = f?.roll3;
    const n = f?.frameNumber;

    if (r1 == null) return false;

    // Frames 1-9
    if (n < 10) {
      if (r1 === 10) return true;      // strike completes frame
      return r2 != null;               // otherwise needs roll2
    }

    // 10th frame
    if (r2 == null) return false;
    const strike = r1 === 10;
    const spare = !strike && (r1 + r2 === 10);

    if (strike || spare) return r3 != null; // needs bonus roll
    return true; // open 10th is complete with 2 rolls
  };

  const getCurrentFrameIndex = (frames) => {
    const idx = (frames || []).findIndex((f) => !isFrameComplete(f));
    return idx === -1 ? 9 : idx; // if all complete, highlight last frame
  };

  return (
    <div className="mt-8 overflow-x-auto">
      <table className="min-w-full border-collapse border border-gray-300 shadow-sm">
        <thead className="bg-gray-800 text-white">
          <tr>
            <th className="p-3 text-left w-48">Player</th>
            {Array.from({ length: 10 }).map((_, i) => (
              <th key={i} className="p-3 border-l border-gray-600 w-16 text-center">
                {i + 1}
              </th>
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
                    {isActivePlayer && (
                      <span className="text-blue-600 animate-pulse text-xs">● Active</span>
                    )}
                  </td>

                  {Array.from({ length: 10 }).map((_, i) => {
                    const frame = frames[i] || { frameNumber: i + 1, roll1: null, roll2: null, roll3: null, score: null };
                    const isCurrentFrame = isActivePlayer && i === currentFrameIndex;

                    // ✅ Only active player's row is clickable (same as your current behavior)
                    const isClickable = isActivePlayer;

                    const roll1Display = frame?.roll1 === 10 ? 'X' : (frame?.roll1 ?? '');

                    // roll2 display: show "/" for spare (frames 1-9), show X for 10, otherwise number/empty
                    const isSpare = frame?.roll1 != null && frame?.roll2 != null && (frame.roll1 + frame.roll2 === 10) && frame.roll1 !== 10;
                    const roll2Display =
                      frame?.roll2 === 10 ? 'X' :
                      isSpare ? '/' :
                      (frame?.roll2 ?? '');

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
                              {roll1Display}
                            </span>

                            <span className="w-1/2 flex items-center justify-center text-sm bg-gray-50 h-full">
                              {roll2Display}
                              {i === 9 && frame?.roll3 != null && (
                                <span className="ml-1 text-xs">({frame.roll3})</span>
                              )}
                            </span>
                          </div>

                          <div className="h-8 flex items-center justify-center font-bold text-gray-900">
                            {frame?.score ?? ''}
                          </div>
                        </div>
                      </td>
                    );
                  })}

                  <td className="p-3 text-center font-bold text-xl text-blue-600">
                    {player.frames && player.frames.length > 0
                      ? (player.frames[player.frames.length - 1]?.score ?? 0)
                      : 0}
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