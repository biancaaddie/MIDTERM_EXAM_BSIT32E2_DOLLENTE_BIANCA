using BowlingApp.API.Data;
using BowlingApp.API.Logic;
using BowlingApp.API.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BowlingApp.API.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class GameController : ControllerBase
    {
        private readonly BowlingContext _context;

        public GameController(BowlingContext context)
        {
            _context = context;
        }

        // ===============================
        // CREATE GAME
        // ===============================
        [HttpPost]
        public async Task<ActionResult<object>> CreateGame([FromBody] List<string> playerNames)
        {
            var names = playerNames
                .Where(n => !string.IsNullOrWhiteSpace(n))
                .Select(n => n.Trim())
                .Take(4)
                .ToList();

            if (names.Count == 0)
                return BadRequest("At least 1 player is required.");

            var game = new Game
            {
                IsFinished = false,
                Players = names.Select(n => new Player
                {
                    Name = n,
                    Frames = Enumerable.Range(1, 10)
                        .Select(i => new Frame { FrameNumber = i })
                        .ToList()
                }).ToList()
            };

            _context.Games.Add(game);
            await _context.SaveChangesAsync();

            return Ok(ToGameResponse(game));
        }

        // ===============================
        // GET GAME
        // ===============================
        [HttpGet("{id}")]
        public async Task<ActionResult<object>> GetGame(int id)
        {
            var game = await _context.Games
                .Include(g => g.Players)
                    .ThenInclude(p => p.Frames)
                .FirstOrDefaultAsync(g => g.Id == id);

            if (game == null) return NotFound();

            foreach (var p in game.Players)
                BowlingLogic.RecalculateScores(p.Frames.ToList());

            await _context.SaveChangesAsync();

            return Ok(ToGameResponse(game));
        }

        // ===============================
        // ROLL BALL
        // ===============================
        [HttpPost("{gameId}/roll")]
        public async Task<IActionResult> Roll(int gameId, [FromBody] RollRequest request)
        {
            var game = await _context.Games
                .Include(g => g.Players)
                    .ThenInclude(p => p.Frames)
                .FirstOrDefaultAsync(g => g.Id == gameId);

            if (game == null) return NotFound();
            if (game.IsFinished) return BadRequest("Game is already finished.");

            // Determine whose turn it is automatically
            var turn = BowlingLogic.GetCurrentTurn(game.Players.ToList());
            if (turn == null)
            {
                game.IsFinished = true;
                await _context.SaveChangesAsync();
                return Ok(ToGameResponse(game));
            }

            var (currentPlayer, _) = turn.Value;

            // Enforce correct turn
            if (request.PlayerId != currentPlayer.Id)
                return BadRequest($"Not your turn. Current turn is: {currentPlayer.Name}");

            try
            {
                var frames = currentPlayer.Frames.ToList();
                var currentFrame = BowlingLogic.GetCurrentFrame(frames);

                BowlingLogic.ApplyRoll(currentFrame, request.Pins);

                // Recalculate scores for ALL players
                foreach (var p in game.Players)
                    BowlingLogic.RecalculateScores(p.Frames.ToList());

                if (game.Players.All(p => BowlingLogic.IsPlayerFinished(p.Frames.ToList())))
                    game.IsFinished = true;

                await _context.SaveChangesAsync();

                return Ok(ToGameResponse(game));
            }
            catch (ArgumentException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(ex.Message);
            }
        }

        // ================================
        // RESPONSE FORMAT
        // ================================
        private static object ToGameResponse(Game game)
        {
            var turn = BowlingLogic.GetCurrentTurn(game.Players.ToList());

            return new
            {
                id = game.Id,
                isFinished = game.IsFinished,

                currentPlayerId = turn?.player.Id,
                currentPlayerName = turn?.player.Name,
                currentFrameNumber = turn?.frame.FrameNumber,

                players = game.Players.Select(p => new
                {
                    id = p.Id,
                    name = p.Name,
                    frames = p.Frames
                        .OrderBy(f => f.FrameNumber)
                        .Select(f => new
                        {
                            frameNumber = f.FrameNumber,
                            roll1 = f.Roll1,
                            roll2 = f.Roll2,
                            roll3 = f.Roll3,
                            score = f.Score
                        })
                })
            };
        }
    }

    public class RollRequest
    {
        public int PlayerId { get; set; }
        public int Pins { get; set; }
    }
}