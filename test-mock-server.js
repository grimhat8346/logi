const axios = require('axios')

const BASE_URL = 'http://localhost:3000'
const SERVICE_ID = 'test-service-id'

async function testMockServer() {
	console.log('🧪 Testing Mock Server...\n')

	try {
		// Test 1: Health Check
		console.log('1. Testing Health Check...')
		const healthResponse = await axios.get(`${BASE_URL}/health`)
		console.log('✅ Health Check:', healthResponse.data)
		console.log('')

		// Test 2: Login
		console.log('2. Testing Login...')
		const loginResponse = await axios.post(
			`${BASE_URL}/user/login`,
			{
				username: 'john.doe@example.com',
				password: 'testpass123',
			},
			{
				headers: {
					'X-Service-Id': SERVICE_ID,
					'Content-Type': 'application/json',
				},
			}
		)

		const { token, userId } = loginResponse.data
		console.log('✅ Login successful')
		console.log('   User ID:', userId)
		console.log('   Token:', token.substring(0, 20) + '...')
		console.log('')

		// Test 3: Get User Info
		console.log('3. Testing Get User Info...')
		const userInfoResponse = await axios.get(
			`${BASE_URL}/user/info/${userId}`,
			{
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json',
				},
			}
		)

		const { walletId } = userInfoResponse.data
		console.log('✅ User Info retrieved')
		console.log('   Wallet ID:', walletId)
		console.log('   User:', userInfoResponse.data.name)
		console.log('')

		// Test 4: Get Wallet (should be empty initially)
		console.log('4. Testing Get Wallet (initial state)...')
		const walletResponse = await axios.get(`${BASE_URL}/wallet/${walletId}`, {
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json',
			},
		})

		console.log('✅ Wallet retrieved')
		console.log('   Currency Clips:', walletResponse.data.currencyClips.length)
		console.log('   Wallet Data:', walletResponse.data)
		console.log('')

		// Test 5: Create Credit Transaction
		console.log('5. Testing Credit Transaction...')
		const transactionResponse = await axios.post(
			`${BASE_URL}/wallet/${walletId}/transaction`,
			{
				currency: 'EUR',
				amount: 100.5,
				type: 'credit',
			},
			{
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json',
				},
			}
		)

		console.log('✅ Transaction created')
		console.log('   Transaction ID:', transactionResponse.data.transactionId)
		console.log('   Status:', transactionResponse.data.status)
		if (transactionResponse.data.outcome) {
			console.log('   Outcome:', transactionResponse.data.outcome)
		}
		console.log('')

		// Test 6: Get Wallet (after transaction)
		console.log('6. Testing Get Wallet (after transaction)...')
		const updatedWalletResponse = await axios.get(
			`${BASE_URL}/wallet/${walletId}`,
			{
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json',
				},
			}
		)

		console.log('✅ Updated Wallet retrieved')
		console.log(
			'   Currency Clips:',
			updatedWalletResponse.data.currencyClips.length
		)
		if (updatedWalletResponse.data.currencyClips.length > 0) {
			const eurClip = updatedWalletResponse.data.currencyClips[0]
			console.log('   EUR Balance:', eurClip.balance)
			console.log('   Transaction Count:', eurClip.transactionCount)
		}
		console.log('')

		// Test 7: Get Transaction Details
		console.log('7. Testing Get Transaction Details...')
		const transactionDetailsResponse = await axios.get(
			`${BASE_URL}/wallet/${walletId}/transaction/${transactionResponse.data.transactionId}`,
			{
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json',
				},
			}
		)

		console.log('✅ Transaction Details retrieved')
		console.log('   Full Transaction:', transactionDetailsResponse.data)
		console.log('')

		console.log('🎉 All tests passed! Mock server is working correctly.')
		console.log('\n📋 Summary:')
		console.log('   - Health check: ✅')
		console.log('   - Authentication: ✅')
		console.log('   - User info: ✅')
		console.log('   - Wallet operations: ✅')
		console.log('   - Transaction processing: ✅')
		console.log('   - Transaction details: ✅')
	} catch (error) {
		console.error('❌ Test failed:', error.message)
		if (error.response) {
			console.error('   Status:', error.response.status)
			console.error('   Data:', error.response.data)
		}
		process.exit(1)
	}
}

// Run the test
testMockServer()
