const API_BASE = import.meta.env.VITE_API_BASE; // e.g. http://localhost:5035

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;
  return await res.json();
}

export const createGame = async (playerNames) => {
  return await request("/api/game", {
    method: "POST",
    body: JSON.stringify(playerNames),
  });
};

export const getGame = async (gameId) => {
  return await request(`/api/game/${gameId}`, { method: "GET" });
};

export const rollBall = async (gameId, playerId, pins) => {
  return await request(`/api/game/${gameId}/roll`, {
    method: "POST",
    body: JSON.stringify({ playerId, pins }),
  });
};