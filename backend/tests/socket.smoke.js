
require("dotenv").config();

const { io } = require("socket.io-client");
const jwt = require("jsonwebtoken");

const BASE = process.env.API_URL || "http://localhost:5000";

// Create a valid JWT for our test user.
const token = jwt.sign(
    { role: "user" },
    process.env.ACCESS_TOKEN_SECRET,
    {
        subject: "2",
        expiresIn: "15m"
    }
);

// Test 1: Connection with a valid token.
function testValidToken() {
    return new Promise((resolve) => {
        const socket = io(BASE, {
            auth: { token },
            reconnection: false,
            timeout: 5000
        });

        socket.on("connect", () => {
            console.log("PASS: Valid token accepted");
            socket.disconnect();
            resolve(true);
        });

        socket.on("connect_error", (error) => {
            console.log("FAIL: Valid token rejected:", error.message);
            socket.disconnect();
            resolve(false);
        });
    });
}

// Test 2: Connection without a token.
function testMissingToken() {
    return new Promise((resolve) => {
        const socket = io(BASE, {
            reconnection: false,
            timeout: 5000
        });

        socket.on("connect", () => {
            console.log("FAIL: Missing token accepted");
            socket.disconnect();
            resolve(false);
        });

        socket.on("connect_error", (error) => {
            console.log("PASS: Missing token rejected:", error.message);
            socket.disconnect();
            resolve(true);
        });
    });
}

// Test 3: Connection with an invalid token.
function testInvalidToken() {
    return new Promise((resolve) => {
        const socket = io(BASE, {
            auth: { token: "invalid.token.here" },
            reconnection: false,
            timeout: 5000
        });

        socket.on("connect", () => {
            console.log("FAIL: Invalid token accepted");
            socket.disconnect();
            resolve(false);
        });

        socket.on("connect_error", (error) => {
            console.log("PASS: Invalid token rejected:", error.message);
            socket.disconnect();
            resolve(true);
        });
    });
}
// Test 4: Receive a submission update.
function testSubmissionUpdate() {
    return new Promise((resolve) => {
        const socket = io(BASE, {
            auth: { token },
            reconnection: false,
            timeout: 5000
        });

        const timeout = setTimeout(() => {
            console.log("FAIL: Submission update timed out");
            socket.disconnect();
            resolve(false);
        }, 20000);

        socket.on("connect", async () => {
            try {
                const response = await fetch(`${BASE}/api/submissions`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        problemId: 1,
                        sourceCode: `
#include <iostream>
using namespace std;
int main() {
    int a, b;
    cin >> a >> b;
    cout << a + b << endl;
    return 0;
}
`
                    })
                });

                if (!response.ok) {
                    throw new Error(`Submission failed: HTTP ${response.status}`);
                }

                console.log("Submission created. Waiting for Socket.IO event...");
            } catch (error) {
                clearTimeout(timeout);
                console.log("FAIL:", error.message);
                socket.disconnect();
                resolve(false);
            }
        });

        socket.on("submission:updated", (data) => {
            clearTimeout(timeout);

            console.log("Received submission:updated!");
            console.log("Verdict:", data.verdict);
            console.log("Passed tests:", data.passedTests);
            console.log("Total tests:", data.totalTests);

            socket.disconnect();
            resolve(true);
        });

        socket.on("connect_error", (error) => {
            clearTimeout(timeout);
            console.log("FAIL: Socket connection:", error.message);
            socket.disconnect();
            resolve(false);
        });
    });
}
// Run all tests.
async function main() {
    const results = [];

    results.push(await testValidToken());
    results.push(await testMissingToken());
    results.push(await testInvalidToken());
    results.push(await testSubmissionUpdate());

    const passed = results.filter(Boolean).length;
    const failed = results.length - passed;

    console.log(`\n${passed} passed, ${failed} failed`);

    process.exit(failed === 0 ? 0 : 1);
}

main();
