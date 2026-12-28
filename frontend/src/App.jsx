
import { useState, useEffect, useRef } from 'react'
import { io } from 'socket.io-client'
import {
  loginUser,
  refreshAccessToken,
  submitCode,
  fetchContests,
  fetchContest,
  registerForContest,
  fetchLeaderboard
} from './api'
import './App.css'
function App() {
  const [problems, setProblems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [selectedProblem, setSelectedProblem] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')

  // Authentication states
  const [showLogin, setShowLogin] = useState(false)
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [accessToken, setAccessToken] = useState('')
  const [user, setUser] = useState(null)
  const [loginError, setLoginError] = useState('')
  const [loginLoading, setLoginLoading] = useState(false)

  // Code submission states
  const [sourceCode, setSourceCode] = useState(
    '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    int a, b;\n    cin >> a >> b;\n    cout << a + b << endl;\n    return 0;\n}'
  )

  const [submitting, setSubmitting] = useState(false)
  const [submissionId, setSubmissionId] = useState(null)
  const [verdict, setVerdict] = useState('')
  const [passedTests, setPassedTests] = useState(null)
  const [totalTests, setTotalTests] = useState(null)
  const [timeMs, setTimeMs] = useState(null)
  const [submissionError, setSubmissionError] = useState('')
  // Contest states
  const [contests, setContests] = useState([])
  const [selectedContest, setSelectedContest] = useState(null)
  const [leaderboard, setLeaderboard] = useState([])

  const [contestLoading, setContestLoading] = useState(false)
  const [contestError, setContestError] = useState('')
  const [registerLoading, setRegisterLoading] = useState(false)
  const [contestMessage, setContestMessage] = useState('')

  // Tracks which submission's result should be displayed
  const activeSubmissionIdRef = useRef(null)
  const socketRef = useRef(null)
  const selectedContestIdRef = useRef(null)

  // Clear previous submission result
  function clearSubmissionResult() {
    activeSubmissionIdRef.current = null
    setSubmissionId(null)
    setVerdict('')
    setPassedTests(null)
    setTotalTests(null)
    setTimeMs(null)
    setSubmissionError('')
  }

  // Restore login session when the page loads
  useEffect(() => {
    async function restoreSession() {
      try {
        const newAccessToken = await refreshAccessToken()

        const response = await fetch(
          'http://localhost:5000/api/users/me',
          {
            headers: {
              Authorization: `Bearer ${newAccessToken}`
            },
            credentials: 'include'
          }
        )

        if (!response.ok) {
          throw new Error('Could not restore user session')
        }

        const data = await response.json()

        setAccessToken(newAccessToken)
        setUser(data)

      } catch (err) {
        console.log('No active session to restore.')
      }
    }

    restoreSession()
  }, [])
  // Fetch all contests when the app loads
  useEffect(() => {
    async function loadContests() {
      try {
        const data = await fetchContests()
        setContests(data)
      } catch (error) {
        console.error('Failed to load contests:', error.message)
        setContestError(error.message)
      }
    }

    loadContests()
  }, [])


  // Connect to Socket.IO when the user is logged in
  useEffect(() => {
    if (!accessToken) return

    const socket = io('http://localhost:5000', {
      auth: {
        token: accessToken
      }
    })

    socketRef.current = socket
    selectedContestIdRef.current = selectedContest?.id ?? null

    socket.on('connect', () => {
      console.log('Connected to CodeArena WebSocket!')

      // Join the selected contest's room
      if (selectedContest?.id) {
        socket.emit(
          'contest:join',
          { contestId: selectedContest.id },
          (response) => {
            if (response?.success) {
              console.log('Joined contest room:', selectedContest.id)
            } else {
              console.log('Could not join contest room:', response?.error)
            }
          }
        )
      }
    })

    socket.on('connect_error', (error) => {
      console.error('WebSocket connection failed:', error.message)
    })

    socket.on('submission:updated', (data) => {
      console.log('Live submission update:', data)

      if (data.submissionId !== activeSubmissionIdRef.current) {
        return
      }

      setSubmissionId(data.submissionId)
      setVerdict(data.verdict)
      setPassedTests(data.passedTests)
      setTotalTests(data.totalTests)
      setTimeMs(data.timeMs)
    })

    socket.on('leaderboard:updated', async (data) => {
      console.log('Live leaderboard update:', data)

      if (Number(data.contestId) !== selectedContestIdRef.current) {
        return
      }

      try {
        const updatedLeaderboard = await fetchLeaderboard(data.contestId)

        if (Number(data.contestId) === selectedContestIdRef.current) {
          setLeaderboard(updatedLeaderboard)
          console.log('Leaderboard refreshed successfully!')
        }
      } catch (error) {
        console.error('Failed to refresh leaderboard:', error.message)
      }
    })

    return () => {
      socket.disconnect()

      if (socketRef.current === socket) {
        socketRef.current = null
      }
    }
  }, [accessToken, selectedContest?.id])


  // Fetch problems
  useEffect(() => {
    async function fetchProblems() {
      try {
        const response = await fetch(
          'http://localhost:5000/api/problems'
        )

        if (!response.ok) {
          throw new Error('Failed to fetch problems')
        }

        const data = await response.json()
        setProblems(data.problems)

      } catch (err) {
        setError(err.message)

      } finally {
        setLoading(false)
      }
    }

    fetchProblems()
  }, [])
  async function openContest(contestId) {
    setContestLoading(true)
    setContestError('')
    setContestMessage('')

    try {
      const contestData = await fetchContest(contestId)
      const leaderboardData = await fetchLeaderboard(contestId)

      setSelectedContest(contestData)
      setLeaderboard(leaderboardData)

    } catch (error) {
      console.error('Failed to open contest:', error.message)
      setContestError(error.message)
    } finally {
      setContestLoading(false)
    }
  }
  // Open a problem
  async function openProblem(problemId) {
    setDetailLoading(true)
    setDetailError('')
    setSelectedProblem(null)
    clearSubmissionResult()

    try {
      const response = await fetch(
        `http://localhost:5000/api/problems/${problemId}`
      )

      if (!response.ok) {
        throw new Error('Could not load problem')
      }

      const data = await response.json()
      setSelectedProblem(data.problem)

    } catch (err) {
      setDetailError(err.message)

    } finally {
      setDetailLoading(false)
    }
  }

  // Return to homepage
  function goBack() {
    setSelectedProblem(null)
    setDetailError('')
    clearSubmissionResult()
  }

  // Login
  async function handleLogin(event) {
    event.preventDefault()

    setLoginError('')
    setLoginLoading(true)

    try {
      const data = await loginUser(identifier, password)

      setAccessToken(data.accessToken)
      setUser(data.user)

      setPassword('')
      setShowLogin(false)

    } catch (err) {
      setLoginError(err.message)

    } finally {
      setLoginLoading(false)
    }
  }

  // Submit code to the backend
  async function handleSubmit() {
    if (!user || !accessToken) {
      setShowLogin(true)
      return
    }

    setSubmitting(true)
    clearSubmissionResult()

    try {
      const data = await submitCode(
        selectedProblem.id,
        sourceCode,
        accessToken,
        selectedContest?.id ?? null
      )

      activeSubmissionIdRef.current = data.submissionId

      setSubmissionId(data.submissionId)
      setVerdict(data.verdict)

    } catch (err) {
      setSubmissionError(err.message)

    } finally {
      setSubmitting(false)
    }
  }

  // Logout
  async function handleLogout() {
    try {
      await fetch('http://localhost:5000/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      })

    } catch (err) {
      console.error('Logout request failed:', err)
    }

    setAccessToken('')
    setUser(null)
    setShowLogin(false)
    clearSubmissionResult()
  }

  return (
    <div className="app">

      {/* Navigation */}
      <nav className="navbar">
        <div className="logo">
          Code<span>Arena</span>
        </div>

        <div className="nav-links">
          <a href="/">Home</a>
          <a
            href="#problems"
            onClick={(event) => {
              event.preventDefault()
              setSelectedProblem(null)
              setSelectedContest(null)
              setShowLogin(false)

              setTimeout(() => {
                document.getElementById('problems')?.scrollIntoView({
                  behavior: 'smooth'
                })
              }, 100)
            }}
          >
            Problems
          </a>
          <a href="#contests">Contests</a>
          <a
            href="#leaderboard"
            onClick={async (event) => {
              event.preventDefault()

              if (selectedContest) {
                document.getElementById('leaderboard')?.scrollIntoView({
                  behavior: 'smooth'
                })
                return
              }

              if (contests.length > 0) {
                await openContest(contests[0].id)

                setTimeout(() => {
                  document.getElementById('leaderboard')?.scrollIntoView({
                    behavior: 'smooth'
                  })
                }, 300)
              }
            }}
          >
            Leaderboard
          </a>
        </div>

        {user ? (
          <div className="user-nav">
            <span className="username">
              Hi, {user.username}
            </span>

            <button
              className="login-btn"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        ) : (
          <button
            className="login-btn"
            onClick={() => {
              setLoginError('')
              setShowLogin(true)
            }}
          >
            Login
          </button>
        )}
      </nav>

      {/* Login Screen */}
      {showLogin && (
        <main className="main-container">
          <section className="problem-details login-section">

            <button
              className="back-button"
              onClick={() => setShowLogin(false)}
            >
              ← Back
            </button>

            <h1>Welcome to CodeArena</h1>
            <p>Login to continue your coding journey.</p>

            <form onSubmit={handleLogin}>

              <label htmlFor="identifier">
                Username or Email
              </label>

              <input
                id="identifier"
                type="text"
                value={identifier}
                onChange={(event) =>
                  setIdentifier(event.target.value)
                }
                placeholder="Enter username or email"
                required
              />

              <label htmlFor="password">
                Password
              </label>

              <input
                id="password"
                type="password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                placeholder="Enter password"
                required
              />

              {loginError && (
                <p className="error">{loginError}</p>
              )}

              <button
                type="submit"
                className="login-btn"
                disabled={loginLoading}
              >
                {loginLoading ? 'Logging in...' : 'Login'}
              </button>

            </form>
          </section>
        </main>
      )}

      {/* Problem Details Loading */}
      {!showLogin && detailLoading && (
        <p className="loading">
          Loading problem details...
        </p>
      )}

      {/* Problem Details Error */}
      {!showLogin && detailError && (
        <p className="error">{detailError}</p>
      )}

      {/* Individual Problem Details */}
      {!showLogin && selectedProblem && (
        <main className="main-container">

          <button onClick={goBack}>
            ← {selectedContest ? 'Back to Contest' : 'Back to Problems'}
          </button>

          <section className="problem-details">

            <div className="problem-heading">
              <div>
                <span className="problem-label">
                  PROBLEM
                </span>

                <h1>{selectedProblem.title}</h1>
              </div>

              <span
                className={`difficulty-badge ${selectedProblem.difficulty?.toLowerCase()}`}
              >
                {selectedProblem.difficulty}
              </span>
            </div>

            <div className="problem-meta">

              <div className="meta-card">
                <span>TIME LIMIT</span>
                <strong>
                  {selectedProblem.timeLimitMs} ms
                </strong>
              </div>

              <div className="meta-card">
                <span>MEMORY LIMIT</span>
                <strong>
                  {selectedProblem.memoryLimitMb} MB
                </strong>
              </div>

            </div>

            <div className="problem-content">

              <div className="problem-section">
                <h3>Problem Statement</h3>
                <p>{selectedProblem.statement}</p>
              </div>

              <div className="problem-section">
                <h3>Input Format</h3>
                <p>{selectedProblem.inputFormat}</p>
              </div>

              <div className="problem-section">
                <h3>Output Format</h3>
                <p>{selectedProblem.outputFormat}</p>
              </div>

              <div className="problem-section">
                <h3>Constraints</h3>
                <p className="constraints-text">
                  {selectedProblem.constraints}
                </p>
              </div>

            </div>

            {/* Code Editor */}
            <div className="code-editor-section">
              <h3>Write Your Code</h3>

              <p>Language: C++17</p>

              <textarea
                className="code-editor"
                value={sourceCode}
                onChange={(event) =>
                  setSourceCode(event.target.value)
                }
                placeholder="Write your C++17 code here..."
                spellCheck={false}
              />

              <button
                className="submit-btn"
                onClick={handleSubmit}
                disabled={submitting}
              >
                {submitting ? 'Submitting...' : 'Submit Code'}
              </button>

              {submissionError && (
                <p className="error">
                  {submissionError}
                </p>
              )}

              {/* Submission Result */}
              {verdict && (
                <div
                  className={`submission-result ${verdict === 'AC' ? 'accepted' : 'rejected'
                    }`}
                >
                  <div className="result-header">
                    <h3>
                      {verdict === 'AC' ? 'ACCEPTED' : verdict}
                    </h3>

                    <span>
                      Submission #{submissionId}
                    </span>
                  </div>

                  <div className="result-stats">

                    <div className="result-stat">
                      <span className="stat-label">
                        TEST CASES
                      </span>

                      <strong>
                        {passedTests !== null && totalTests !== null
                          ? `${passedTests} / ${totalTests}`
                          : 'Processing...'}
                      </strong>
                    </div>

                    <div className="result-stat">
                      <span className="stat-label">
                        EXECUTION TIME
                      </span>

                      <strong>
                        {timeMs !== null
                          ? `${timeMs} ms`
                          : 'Processing...'}
                      </strong>
                    </div>

                  </div>
                </div>
              )}

            </div>
          </section>
        </main>
      )}

      {/* Homepage */}
      {!showLogin && !selectedProblem && !selectedContest && !detailLoading && (
        <main className="main-container">

          <section className="welcome">
            <div>
              <p className="small-heading">
                COMPETITIVE PROGRAMMING PLATFORM
              </p>

              <h1>Welcome to CodeArena.</h1>

              <p className="welcome-text">
                Practice problems, improve your coding skills
                and compete with programmers.
              </p>
            </div>

            <button
              className="explore-btn"
              onClick={() => {
                document.getElementById('problems')?.scrollIntoView({
                  behavior: 'smooth'
                })
              }}
            >
              Explore Problems →
            </button>
          </section>

          <section className="stats">
            <div className="stat-card">
              <h2>{problems.length}</h2>
              <p>Problems</p>
            </div>

            <div className="stat-card">
              <h2>10+</h2>
              <p>Contests</p>
            </div>

            <div className="stat-card">
              <h2>500+</h2>
              <p>Users</p>
            </div>
          </section>

          <section
            className="problems-section"
            id="problems"
          >

            <div className="section-heading">
              <div>
                <h2>Problemset</h2>
                <p>Choose a problem and start solving.</p>
              </div>

              <button className="view-all-btn">
                View all →
              </button>
            </div>

            {loading && (
              <p className="loading">
                Loading problems...
              </p>
            )}

            {!loading && error && (
              <p className="error">{error}</p>
            )}

            {!loading && !error && (
              <div className="problem-table">

                <div className="table-header">
                  <span>ID</span>
                  <span>Problem</span>
                  <span>Difficulty</span>
                  <span>Time Limit</span>
                  <span>Memory</span>
                </div>

                {problems.length === 0 ? (
                  <p className="loading">
                    No problems found.
                  </p>
                ) : (
                  problems.map((problem) => (
                    <div
                      className="problem-row"
                      key={problem.id}
                    >
                      <span>{problem.id}</span>

                      <span
                        className="problem-name"
                        onClick={() => openProblem(problem.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (
                            event.key === 'Enter' ||
                            event.key === ' '
                          ) {
                            event.preventDefault()
                            openProblem(problem.id)
                          }
                        }}
                      >
                        {problem.title}
                      </span>

                      <span
                        className={`difficulty ${problem.difficulty}`}
                      >
                        {problem.difficulty}
                      </span>

                      <span>
                        {problem.timeLimitMs} ms
                      </span>

                      <span>
                        {problem.memoryLimitMb} MB
                      </span>
                    </div>
                  ))
                )}

              </div>
            )}
          </section>

          <section className="contest-section" id="contests">
            <h2>Ready for a challenge?</h2>

            <p>
              Participate in coding contests and test your skills.
            </p>

            {contestError && (
              <p className="error-message">{contestError}</p>
            )}

            {contests.length === 0 && !contestError ? (
              <p>No contests available right now.</p>
            ) : (
              <div className="contest-list">
                {contests.map((contest) => (
                  <div className="contest-card" key={contest.id}>
                    <h3>{contest.title}</h3>

                    <p>{contest.description}</p>

                    <p>
                      Status: <strong>{contest.status}</strong>
                    </p>

                    <p>
                      Participants: {contest.participantCount}
                    </p>

                    <button
                      className="explore-btn"
                      onClick={() => openContest(contest.id)}
                    >
                      View Contest →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

        </main>
      )}
      {/* Contest Details Page */}
      {!showLogin && selectedContest && !selectedProblem && (
        <main className="main-container contest-page">

          <button
            className="contest-back-btn"
            onClick={() => {
              setSelectedContest(null)
              setLeaderboard([])
            }}
          >
            ← Back to Home
          </button>

          {contestLoading ? (
            <p className="loading">Loading contest...</p>
          ) : (
            <>
              {/* Contest Hero */}
              <section className="contest-hero">
                <div className="contest-hero-content">
                  <span className="contest-eyebrow">
                    CODEARENA COMPETITION
                  </span>

                  <h1>{selectedContest.title}</h1>

                  <p>{selectedContest.description}</p>

                  <span className={`contest-status ${selectedContest.status?.toLowerCase()}`}>
                    {selectedContest.status}
                  </span>
                </div>

                <div className="contest-participant-box">
                  <span>REGISTERED PARTICIPANTS</span>
                  <strong>{selectedContest.participantCount}</strong>
                  <small>Competing in this contest</small>
                </div>
              </section>

              {/* Registration */}
              <section className="contest-register-panel">
                <div>
                  <h2>Ready to compete?</h2>
                  <p>Register and start solving the contest problems.</p>
                </div>

                <button
                  className="contest-register-btn"
                  disabled={registerLoading}
                  onClick={async () => {
                    if (!user || !accessToken) {
                      setShowLogin(true)
                      return
                    }

                    setRegisterLoading(true)
                    setContestMessage('')

                    try {
                      await registerForContest(selectedContest.id, accessToken)

                      setContestMessage('Successfully registered for the contest!')

                      const updatedContest = await fetchContest(selectedContest.id)
                      setSelectedContest(updatedContest)

                    } catch (error) {
                      setContestMessage(error.message)
                    } finally {
                      setRegisterLoading(false)
                    }
                  }}
                >
                  {registerLoading ? 'Registering...' : 'Register for Contest'}
                </button>

                {contestMessage && (
                  <p className="contest-message">{contestMessage}</p>
                )}
              </section>

              {/* Contest Problems */}
              <section className="contest-problems-section">
                <div className="contest-section-heading">
                  <div>
                    <span>CHALLENGES</span>
                    <h2>Contest Problems</h2>
                  </div>
                  <p>{selectedContest.problems?.length || 0} Problems</p>
                </div>

                <div className="contest-problem-list">
                  {selectedContest.problems?.map((problem) => (
                    <div className="contest-problem-card" key={problem.id}>
                      <div className="contest-problem-label">
                        {problem.label}
                      </div>

                      <div className="contest-problem-info">
                        <h3>{problem.title}</h3>
                        <span className={`contest-difficulty ${problem.difficulty?.toLowerCase()}`}>
                          {problem.difficulty}
                        </span>
                      </div>

                      <div className="contest-problem-points">
                        <strong>{problem.points}</strong>
                        <span>POINTS</span>
                      </div>

                      <button
                        className="contest-solve-btn"
                        onClick={() => openProblem(problem.id)}
                      >
                        Solve →
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* Live Leaderboard */}
              <section
                id="leaderboard"
                className="contest-leaderboard-section"
              >
                <div className="contest-section-heading">
                  <div>
                    <span>RANKINGS</span>
                    <h2>Live Leaderboard</h2>
                  </div>

                  <div className="live-indicator">
                    <span></span>
                    LIVE
                  </div>
                </div>

                {leaderboard.length === 0 ? (
                  <div className="contest-empty">
                    No leaderboard entries yet.
                  </div>
                ) : (
                  <div className="contest-leaderboard-table">
                    <div className="contest-leaderboard-header">
                      <span>RANK</span>
                      <span>USERNAME</span>
                      <span>SCORE</span>
                      <span>SOLVED</span>
                      <span>PENALTY</span>
                    </div>

                    {leaderboard.map((entry) => (
                      <div className="contest-leaderboard-row" key={entry.userId}>
                        <strong>#{entry.rank}</strong>
                        <span>{entry.username}</span>
                        <span>{entry.score}</span>
                        <span>{entry.solved}</span>
                        <span>{entry.penaltyMinutes} min</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </main>
      )}

    </div>
  )
}

export default App