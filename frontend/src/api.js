
const API_URL = 'http://localhost:5000'

// Login user
export async function loginUser(identifier, password) {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    credentials: 'include',
    body: JSON.stringify({
      identifier,
      password
    })
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Login failed')
  }

  return data
}

// Refresh access token
export async function refreshAccessToken() {
  const response = await fetch(`${API_URL}/api/auth/refresh`, {
    method: 'POST',
    credentials: 'include'
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Session expired')
  }

  return data.accessToken
}

// Submit code

export async function submitCode(problemId, sourceCode, accessToken, contestId = null) {
  const response = await fetch(`${API_URL}/api/submissions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`
    },
    credentials: 'include',
    body: JSON.stringify({
      problemId,
      sourceCode,
      ...(contestId ? { contestId } : {})
    })
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Submission failed')
  }

  return data
}


// Fetch all contests
export async function fetchContests() {
  const response = await fetch(`${API_URL}/api/contests`)
  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Failed to fetch contests')
  }

  return data.contests
}

// Fetch details of one contest
export async function fetchContest(contestId) {
  const response = await fetch(`${API_URL}/api/contests/${contestId}`)
  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Failed to fetch contest')
  }

  return data.contest
}

// Register for a contest
export async function registerForContest(contestId, accessToken) {
  const response = await fetch(
    `${API_URL}/api/contests/${contestId}/register`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`
      },
      credentials: 'include'
    }
  )

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Contest registration failed')
  }

  return data
}

// Fetch contest leaderboard
export async function fetchLeaderboard(contestId) {
  const response = await fetch(
    `${API_URL}/api/contests/${contestId}/leaderboard`
  )

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Failed to fetch leaderboard')
  }

  return data.leaderboard
}
