using BowlingApp.API.Models;
using System.Linq;

namespace BowlingApp.API.Logic
{
    public static class BowlingLogic
    {
        public static void ApplyRoll(Frame frame, int pins)
        {
            if (pins < 0 || pins > 10)
                throw new ArgumentException("Pins must be 0..10.");

            if (frame.FrameNumber < 10)
            {
                if (frame.Roll1 is null)
                {
                    frame.Roll1 = pins;
                    return;
                }

                if (frame.Roll1 == 10)
                    throw new ArgumentException("This frame is already a strike.");

                if (frame.Roll2 is null)
                {
                    if (frame.Roll1.Value + pins > 10)
                        throw new ArgumentException("Frame total cannot exceed 10.");

                    frame.Roll2 = pins;
                    return;
                }

                throw new ArgumentException("Frame already complete.");
            }
            else
            {
                // 10th frame
                if (frame.Roll1 is null)
                {
                    frame.Roll1 = pins;
                    return;
                }

                if (frame.Roll2 is null)
                {
                    if (frame.Roll1 != 10 && frame.Roll1.Value + pins > 10)
                        throw new ArgumentException("10th frame first two rolls cannot exceed 10 unless first is strike.");

                    frame.Roll2 = pins;
                    return;
                }

                bool strike = frame.Roll1 == 10;
                bool spare = !strike && (frame.Roll1 + frame.Roll2 == 10);

                if (!strike && !spare)
                    throw new ArgumentException("No bonus roll allowed in 10th frame.");

                if (frame.Roll3 is null)
                {
                    if (strike && frame.Roll2 != 10 && frame.Roll2.Value + pins > 10)
                        throw new ArgumentException("Invalid bonus roll in 10th frame.");

                    frame.Roll3 = pins;
                    return;
                }

                throw new ArgumentException("10th frame already complete.");
            }
        }

        public static Frame GetCurrentFrame(List<Frame> frames)
        {
            var ordered = frames.OrderBy(f => f.FrameNumber).ToList();

            foreach (var f in ordered)
            {
                if (f.FrameNumber < 10)
                {
                    if (f.Roll1 is null) return f;
                    if (f.Roll1 == 10) continue;
                    if (f.Roll2 is null) return f;
                }
                else
                {
                    if (f.Roll1 is null) return f;
                    if (f.Roll2 is null) return f;

                    bool strike = f.Roll1 == 10;
                    bool spare = !strike && (f.Roll1 + f.Roll2 == 10);

                    if ((strike || spare) && f.Roll3 is null)
                        return f;
                }
            }

            throw new InvalidOperationException("Game is complete.");
        }

        public static bool IsPlayerFinished(List<Frame> frames)
        {
            foreach (var f in frames.OrderBy(x => x.FrameNumber))
            {
                if (!IsFrameComplete(f))
                    return false;
            }

            return true;
        }

        // ===============================
        // TURN SWITCHING HELPERS
        // ===============================

        public static bool IsFrameComplete(Frame f)
        {
            if (f.FrameNumber < 10)
            {
                if (f.Roll1 is null) return false;
                if (f.Roll1 == 10) return true;
                return f.Roll2 is not null;
            }

            if (f.Roll1 is null || f.Roll2 is null) return false;

            bool strike = f.Roll1 == 10;
            bool spare = !strike && (f.Roll1 + f.Roll2 == 10);

            if (strike || spare)
                return f.Roll3 is not null;

            return true;
        }

        public static (Player player, Frame frame)? GetCurrentTurn(List<Player> players)
        {
            var orderedPlayers = players.OrderBy(p => p.Id).ToList();

            for (int frameNum = 1; frameNum <= 10; frameNum++)
            {
                foreach (var p in orderedPlayers)
                {
                    var frame = p.Frames
                        .OrderBy(f => f.FrameNumber)
                        .First(f => f.FrameNumber == frameNum);

                    if (!IsFrameComplete(frame))
                        return (p, frame);
                }
            }

            return null; // game complete
        }

        // ================================
        // SCORING
        // ================================

        public static void RecalculateScores(List<Frame> frames)
        {
            var orderedFrames = frames.OrderBy(f => f.FrameNumber).ToList();

            var rolls = new List<int>();

            foreach (var f in orderedFrames)
            {
                if (f.Roll1 is not null) rolls.Add(f.Roll1.Value);

                if (f.FrameNumber < 10)
                {
                    if (f.Roll2 is not null) rolls.Add(f.Roll2.Value);
                }
                else
                {
                    if (f.Roll2 is not null) rolls.Add(f.Roll2.Value);
                    if (f.Roll3 is not null) rolls.Add(f.Roll3.Value);
                }
            }

            foreach (var f in orderedFrames)
                f.Score = null;

            int rollIndex = 0;
            int running = 0;

            for (int frame = 1; frame <= 10; frame++)
            {
                var entity = orderedFrames.First(f => f.FrameNumber == frame);

                if (frame < 10)
                {
                    if (rollIndex >= rolls.Count) return;

                    int r1 = rolls[rollIndex];

                    if (r1 == 10)
                    {
                        if (rollIndex + 2 >= rolls.Count) return;

                        running += 10 + rolls[rollIndex + 1] + rolls[rollIndex + 2];
                        entity.Score = running;
                        rollIndex += 1;
                        continue;
                    }

                    if (rollIndex + 1 >= rolls.Count) return;

                    int r2 = rolls[rollIndex + 1];

                    if (r1 + r2 == 10)
                    {
                        if (rollIndex + 2 >= rolls.Count) return;

                        running += 10 + rolls[rollIndex + 2];
                        entity.Score = running;
                        rollIndex += 2;
                        continue;
                    }

                    running += (r1 + r2);
                    entity.Score = running;
                    rollIndex += 2;
                }
                else
                {
                    if (rollIndex + 1 >= rolls.Count) return;

                    int r1 = rolls[rollIndex];
                    int r2 = rolls[rollIndex + 1];

                    bool strike = r1 == 10;
                    bool spare = !strike && (r1 + r2 == 10);

                    int needed = (strike || spare) ? 3 : 2;

                    if (rollIndex + (needed - 1) >= rolls.Count) return;

                    int sum = 0;
                    for (int i = 0; i < needed; i++)
                        sum += rolls[rollIndex + i];

                    running += sum;
                    entity.Score = running;
                    return;
                }
            }
        }
    }
}