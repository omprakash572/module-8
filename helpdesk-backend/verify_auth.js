const crypto = require('crypto');
const fs = require('fs');

const BASE_URL = 'http://localhost:5000/api/v1/auth';
let accessToken = '';
let cookieHeader = '';

async function testRegister() {
    console.log('\n--- Testing Register ---');
    const email = `test_${crypto.randomBytes(4).toString('hex')}@example.com`;
    console.log(`Registering user: ${email}`);
    const response = await fetch(`${BASE_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            firstName: 'Test',
            lastName: 'User',
            email,
            password: 'Password123'
        })
    });

    const data = await response.json();
    console.log(`Status: ${response.status}`);
    if (!response.ok) {
        const errorMsg = `Error Response: ${JSON.stringify(data, null, 2)}\n`;
        console.log(errorMsg);
        fs.writeFileSync('verification_error.log', errorMsg);
    } else {
        console.log('Success Response Data (User ID):', data.data.id);
    }

    if (response.ok) {
        accessToken = data.token;
        // Extract cookie manually since fetch doesn't handle cookie jar automatically in simple script
        const setCookie = response.headers.get('set-cookie');
        if (setCookie) {
            cookieHeader = setCookie.split(';')[0];
            console.log('Cookie received:', cookieHeader);
        }
    }
}

async function testGetMe() {
    console.log('\n--- Testing Get Me (Protected) ---');
    const response = await fetch(`${BASE_URL}/me`, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
        }
    });

    const data = await response.json();
    console.log(`Status: ${response.status}`);
    if (!response.ok) console.log('Error:', data);
    else console.log('User:', data.data.email);
}

async function testRefreshToken() {
    console.log('\n--- Testing Refresh Token ---');
    const response = await fetch(`${BASE_URL}/refresh-token`, {
        method: 'POST',
        headers: {
            'Cookie': cookieHeader,
            'Content-Type': 'application/json'
        }
    });

    const data = await response.json();
    console.log(`Status: ${response.status}`);
    if (!response.ok) console.log('Error:', data);

    if (response.ok) {
        accessToken = data.token; // Update access token
        console.log('Token refreshed successfully');
    }
}

async function testLogout() {
    console.log('\n--- Testing Logout ---');
    const response = await fetch(`${BASE_URL}/logout`, {
        method: 'POST',
        headers: {
            'Cookie': cookieHeader,
            'Content-Type': 'application/json'
        }
    });
    const data = await response.json();
    console.log(`Status: ${response.status}`);
    console.log('Message:', data.message);
}


async function runTests() {
    try {
        await testRegister();
        if (accessToken) {
            await testGetMe();
            if (cookieHeader) {
                await testRefreshToken();
                // Verify new token works
                await testGetMe();
                await testLogout();
            } else {
                console.log('Skipping Refresh/Logout tests due to missing cookie');
            }
        } else {
            console.log('Skipping validation tests due to register failure');
        }
    } catch (error) {
        console.error('Test Failed:', error);
    }
}

runTests();
